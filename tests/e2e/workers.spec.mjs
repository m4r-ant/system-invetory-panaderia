import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import pg from 'pg';
import {addDays,localDate} from '../../lib/rules.mjs';

const password=process.env.BAKERY_E2E_PASSWORD;
test.use({actionTimeout:15_000});

async function signIn(page,username,home){
 await page.goto('/login');
 const submit=page.getByRole('button',{name:'Ingresar',exact:true});
 await expect(submit).toBeEnabled();
 await page.getByRole('textbox',{name:'Usuario o correo',exact:true}).fill(username);
 await page.getByLabel('Contraseña',{exact:true}).fill(password);
 await submit.click();
 await expect(page).toHaveURL(new RegExp(home+'$'));
}
const button=(page,name)=>page.getByRole('button',{name,exact:true});

test('del pedido sugerido a la vitrina y a los sobrantes',async({browser,baseURL})=>{
 test.slow();
 const phone={baseURL,viewport:{width:390,height:844}},origin=new URL(baseURL).origin,today=localDate(),yesterday=addDays(today,-1);
 const open=async options=>(await browser.newContext(options)).newPage();
 const shot=async(page,name)=>{if(process.env.BAKERY_E2E_SHOTS)await page.screenshot({path:process.env.BAKERY_E2E_SHOTS+'/w'+name+'.png',fullPage:true});};
 const post=async(page,path,data)=>{const r=await page.request.post('/api/v1/'+path,{headers:{Origin:origin,'Idempotency-Key':randomUUID()},data});await expect(r).toBeOK();return r.json();};
 const owner=await open({baseURL}),baker=await open(phone),seller=await open(phone);
 await signIn(owner,'dueno','/admin');
 const code=randomUUID().slice(0,6).toUpperCase(),roll='Pan de prueba '+code,pudding='Budín '+code;
 const finished={kind:'finished',unit:'unidad',areas:['bakery','sales'],minStock:0,sellable:true,priceCents:50};
 const {id:rollId}=await post(owner,'products',{...finished,sku:'ROLL-'+code,name:roll});
 await post(owner,'products',{...finished,sku:'PUD-'+code,name:pudding});
 const running=(await (await owner.request.get('/api/v1/cash/sessions')).json()).find(s=>!s.closed_at);
 if(running)await post(owner,'cash/close',{sessionId:running.id,countedCents:0,note:'E2E',leftovers:[]});
 // The API rejects past orders and sales, so the history goes straight to the disposable database.
 const db=new pg.Client({connectionString:process.env.DATABASE_URL});await db.connect();
 try{
  const user=async name=>(await db.query('SELECT id FROM users WHERE username=$1',[name])).rows[0].id;
  await db.query("INSERT INTO production_plans(product_id,created_by,operational_date,shift,target) VALUES($1,$2,$3,'night',100)",[rollId,await user('dueno'),yesterday]);
  for(const [weeks,units] of [[1,80],[2,101]]){
   const day=addDays(today,1-7*weeks);
   const m=(await db.query("INSERT INTO inventory_movements(type,actor_id,operational_date) VALUES('sale',$1,$2) RETURNING id",[await user('vendedora'),day])).rows[0].id;
   const s=(await db.query("INSERT INTO sales(seller_id,movement_id,total_cents,payment_method,operational_date) VALUES($1,$2,$3,'cash',$4) RETURNING id",[await user('vendedora'),m,units*50,day])).rows[0].id;
   await db.query('INSERT INTO sale_lines VALUES($1,$2,$3,50)',[s,rollId,units]);
  }
 }finally{await db.end();}

 // The owner reviews and approves the suggestion.
 await owner.reload();
 await expect(owner.getByText('Pedido sugerido para mañana',{exact:true})).toBeVisible();
 await owner.getByRole('link',{name:/Pedido sugerido para mañana/}).click();
 const suggestion=owner.getByRole('region',{name:'Pedido sugerido'}).getByRole('group',{name:roll,exact:true});
 await expect(suggestion.getByLabel('Cantidad')).toHaveValue('91');
 await expect(suggestion).toContainText(/Promedio vendido en los últimos 2 /);
 await shot(owner,'1-sugerido');
 await signIn(baker,'panadero','/panaderia');
 const nightOrder=baker.getByRole('article',{name:roll,exact:true});
 await expect(nightOrder).toHaveCount(1);
 await suggestion.getByLabel('Cantidad').fill('95');
 await owner.getByRole('button',{name:/^Aprobar y enviar/}).click();
 await expect(owner.getByText(/enviados? a los trabajadores/)).toBeVisible();
 await baker.reload();
 await expect(nightOrder).toHaveCount(2);
 await expect(nightOrder.filter({hasText:'Pedido para una próxima fecha.'})).toContainText('95');

 // After midnight the baker still records last night's order, with the burnt units apart.
 await expect(baker.getByRole('heading',{name:/^Ayer · Turno noche/})).toBeVisible();
 const last=nightOrder.filter({hasText:'Falta anotar'}).first();
 await last.getByRole('button',{name:'Anotar preparado',exact:true}).click();
 await expect(button(last,'Guardar')).toBeDisabled();
 await last.getByLabel('¿Cuánto salió bien?',{exact:true}).fill('96');
 await last.getByLabel(/¿Cuánto se quemó/).fill('4');
 await last.getByRole('combobox',{name:'¿Qué pasó?',exact:true}).selectOption('Se quemó');
 await shot(baker,'2-panadero');
 await button(last,'Guardar').click();
 await expect(baker.getByText(/Falta que ventas confirme/)).toBeVisible();
 await baker.goto('/panaderia/consumo');
 await button(baker,'Queda poco: Levadura').click();
 await expect(baker.getByText('Ya se avisó que queda poco',{exact:true})).toBeVisible();
 await shot(baker,'3-insumos');

 // The seller counts fewer than recorded.
 await signIn(seller,'vendedora','/ventas');
 const delivery=seller.getByRole('article',{name:'Entrega de '+roll,exact:true});
 await expect(delivery).toContainText('96');
 await delivery.getByLabel('¿Cuántos recibiste?',{exact:true}).fill('94');
 await expect(delivery).toContainText('El dueño verá la diferencia');
 await shot(seller,'4-entrega');
 await button(delivery,'Confirmar recepción').click();
 await expect(delivery).toHaveCount(0);

 // Closing splits the leftovers three ways.
 await seller.getByRole('combobox',{name:'Turno',exact:true}).selectOption('day');
 await seller.getByLabel('Dinero inicial en la caja (S/)',{exact:true}).fill('0');
 await button(seller,'Abrir caja').click();
 await expect(seller.getByText('Tú tienes la caja',{exact:true})).toBeVisible();
 await seller.goto('/ventas/caja');
 await expect(seller.locator('.leftover-row').first()).toBeVisible();
 for(const row of await seller.locator('.leftover-row').all())await row.getByLabel('Se queda para vender').fill('0');
 const left=seller.getByRole('group',{name:roll,exact:true});
 await left.getByLabel('Se queda para vender').fill('20');
 await left.getByLabel('Para budín o pan molido').fill('12');
 await left.getByLabel('Merma').fill('3');
 await seller.getByLabel('Efectivo contado en la caja (S/)',{exact:true}).fill('0');
 await shot(seller,'5-cierre');
 await button(seller,'Revisar cierre').click();
 await button(seller,'Confirmar cierre').click();
 await expect(seller.getByText(/Caja cerrada/)).toBeVisible();

 await baker.goto('/panaderia/registro');
 const leftovers=baker.getByRole('region',{name:'Sobrantes para budín o pan molido'});
 await leftovers.getByRole('checkbox',{name:new RegExp('12 × '+roll)}).check();
 await leftovers.getByRole('combobox',{name:'¿Qué salió?',exact:true}).selectOption({label:pudding});
 await leftovers.getByLabel('¿Cuántas unidades salieron?',{exact:true}).fill('8');
 await leftovers.getByRole('combobox',{name:'Turno',exact:true}).selectOption('day');
 await shot(baker,'6-budin');
 await button(leftovers,'Guardar sobrantes usados').click();
 await expect(baker.getByText('Sobrantes anotados.',{exact:true})).toBeVisible();
 await baker.goto('/panaderia/historial');
 await expect(baker.getByRole('region',{name:'Producción anotada'})).toContainText('Ventas recibió 94');

 // The owner sees the warning, the difference and the origin of the pudding.
 await owner.goto('/admin');
 await expect(owner.getByRole('region',{name:'Insumos que quedan pocos'})).toContainText('Levadura');
 await expect(owner.getByText(/no coincide/)).toBeVisible();
 await shot(owner,'7-dueno');
 await button(owner,'Quitar aviso de Levadura').click();
 await expect(owner.getByRole('region',{name:'Insumos que quedan pocos'})).toHaveCount(0);
 await owner.goto('/admin/produccion');
 const records=owner.getByRole('region',{name:'Producción anotada'});
 await expect(records).toContainText('Ventas recibió 94');
 await expect(records).toContainText('Quemado o malogrado: 4. Se quemó');
 await expect(records).toContainText('Hecho con sobrantes: 12 × '+roll);
 await shot(owner,'8-produccion');
});

test('cada ayudante apoya a una sola área',async({page})=>{
 await signIn(page,'dueno','/admin');
 await page.goto('/admin/usuarios');
 const username='ay'+randomUUID().slice(0,6);
 await page.getByLabel('Usuario',{exact:true}).fill(username);
 await page.getByLabel('Nombre visible',{exact:true}).fill('Ayudante '+username);
 await page.getByRole('combobox',{name:'Rol',exact:true}).selectOption('helper');
 await page.getByLabel('Contraseña inicial',{exact:true}).fill(password);
 await page.getByRole('combobox',{name:'¿A qué área ayuda?',exact:true}).selectOption('pastry');
 await button(page,'Crear cuenta').click();
 const area=page.getByRole('combobox',{name:'Área de Ayudante '+username,exact:true});
 await expect(area).toHaveValue('pastry');
 await area.selectOption('bakery');
 await expect(page.getByText('Área del ayudante actualizada.',{exact:true})).toBeVisible();
 await expect(area).toHaveValue('bakery');
});
