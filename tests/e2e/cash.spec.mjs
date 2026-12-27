import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';

const password=process.env.BAKERY_E2E_PASSWORD;
test.use({actionTimeout:15_000});

async function signIn(page,username,home){
 await page.goto('/login');
 const submit=page.getByRole('button',{name:'Ingresar',exact:true});
 await expect(submit).toBeEnabled();
 await page.getByRole('textbox',{name:'Usuario o correo',exact:true}).fill(username);
 await page.getByLabel('Contraseña',{exact:true}).fill(password);
 await submit.click();
 await expect(page).toHaveURL(new RegExp(home+'$'),{timeout:45_000});
}
const amount=(page,name)=>page.getByRole('spinbutton',{name:'Cantidad '+name,exact:true});
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const tab=(page,name)=>page.getByRole('navigation',{name:'Navegación rápida'}).getByRole('link',{name,exact:true});

test('un turno completo entre la líder y su compañera, desde el celular',async({browser,baseURL},info)=>{
 test.slow();
 const phone={baseURL,viewport:{width:390,height:844}};
 const open=async options=>(await browser.newContext(options)).newPage();
 const owner=await open({baseURL});
 await signIn(owner,'dueno','/admin');
 const headers={Origin:new URL(baseURL).origin},helperName='apoyo'+randomUUID().slice(0,6);
 await expect(await owner.request.post('/api/v1/users',{headers,data:{username:helperName,name:'Rosa Apoyo',role:'seller',areas:['sales'],password}})).toBeOK();
 // Other tests share this database: start from a closed register.
 const running=(await (await owner.request.get('/api/v1/cash/sessions')).json()).find(s=>!s.closed_at);
 if(running)await expect(await owner.request.post('/api/v1/cash/close',{headers:{...headers,'Idempotency-Key':randomUUID()},data:{sessionId:running.id,countedCents:0,note:'E2E',leftovers:[]}})).toBeOK();
 const shot=async(page,name)=>{await page.screenshot({path:info.outputPath(name+'.png'),fullPage:true});
  if(process.env.BAKERY_E2E_SHOTS)await page.screenshot({path:process.env.BAKERY_E2E_SHOTS+'/'+name+'.png',fullPage:true});};

 const leader=await open(phone),helper=await open(phone);
 await signIn(leader,'vendedora','/ventas');
 await signIn(helper,helperName,'/ventas');
 await expect(helper.getByRole('heading',{name:/La caja está cerrada/})).toBeVisible();
 await leader.getByRole('combobox',{name:'Turno',exact:true}).selectOption('day');
 await leader.getByLabel('Dinero inicial en la caja (S/)',{exact:true}).fill('50');
 await shot(leader,'1-abrir');
 await button(leader,'Abrir caja').click();
 await expect(leader.getByText('Tú tienes la caja',{exact:true})).toBeVisible();

 const filter=leader.getByRole('group',{name:'Filtrar por categoría'});
 await button(filter,'Bebidas').click();
 await expect(amount(leader,'Agua mineral')).toBeVisible();
 await expect(amount(leader,'Pan francés')).toHaveCount(0);
 await shot(leader,'7-burbujas');
 // The leader has a sale in progress when the order arrives.
 await amount(leader,'Agua mineral').fill('1');
 await expect(helper.getByText(/^Cobra Vendedora demo/)).toBeVisible();
 await expect(helper.getByRole('combobox',{name:/Medio de pago/})).toHaveCount(0);
 await amount(helper,'Pan francés').fill('10');
 await helper.getByLabel('Nota para la caja (opcional)',{exact:true}).fill('Me dio S/ 20');
 await button(helper,'Enviar a la caja').click();
 await expect(helper.getByText('Esperando cobro',{exact:true})).toBeVisible();
 await shot(helper,'2-atiende');

 const queue=leader.getByRole('region',{name:'Pedidos por cobrar'});
 await expect(queue.getByText('Me dio S/ 20',{exact:true})).toBeVisible();
 await expect(queue.getByText('Rosa Apoyo',{exact:true})).toBeVisible();
 await expect(queue.getByRole('button',{name:/^Cobrar/})).toBeDisabled();
 await queue.getByRole('combobox',{name:'Medio de pago'}).selectOption('cash');
 await queue.getByLabel('¿Con cuánto paga? (opcional)',{exact:true}).fill('20');
 await expect(queue.getByText(/Vuelto/)).toContainText('15.00');
 await shot(leader,'3-cobrar');
 await queue.getByRole('button',{name:/^Cobrar/}).click();
 await expect(leader.getByText(/Venta registrada/)).toContainText('5.00');
 await expect(amount(leader,'Agua mineral')).toHaveValue('1');
 await expect(helper.getByText('Cobrado',{exact:true})).toBeVisible();

 await leader.getByRole('combobox',{name:/Medio de pago/}).selectOption('yape');
 await button(leader,'Confirmar venta').click();
 await expect(leader.getByText(/Venta registrada/)).toContainText('1.50');

 await tab(leader,'Historial').click();
 const mistake=leader.locator('details.simple-sale').filter({hasText:'Agua mineral'}).first();
 await mistake.locator('summary').first().click();
 await mistake.getByText('Anular venta',{exact:true}).click();
 await mistake.getByLabel('Motivo de la anulación',{exact:true}).fill('Se cobró dos veces');
 await mistake.getByRole('combobox').selectOption('none');
 await button(mistake,'Confirmar anulación').click();
 await expect(leader.getByText('Venta anulada.',{exact:true})).toBeVisible();

 await tab(helper,'Caja').click();
 await expect(helper.getByText(/Solo Vendedora demo puede cobrar/)).toBeVisible();
 await tab(leader,'Caja').click();
 await leader.getByRole('combobox',{name:'¿Qué pasó?',exact:true}).selectOption('supplier');
 await leader.getByLabel('Monto en efectivo (S/)',{exact:true}).fill('12.50');
 await leader.getByLabel('Detalle (opcional)',{exact:true}).fill('Huevos');
 await button(leader,'Guardar evento').click();
 await expect(leader.getByText('Evento de caja guardado.',{exact:true})).toBeVisible();
 await expect(leader.locator('.cash-event')).toContainText('12.50');
 await shot(leader,'8-eventos');
 await expect(leader.locator('.leftover-row').first()).toBeVisible();
 for(const row of await leader.locator('.leftover-row').all())await row.getByLabel('Se queda para vender').fill('0');
 const bread=leader.getByRole('group',{name:'Pan francés',exact:true});
 await bread.getByLabel('Se queda para vender').fill('6');
 await bread.getByLabel('Merma').fill('2');
 await leader.getByLabel('Efectivo contado en la caja (S/)',{exact:true}).fill('41.50');
 await button(leader,'Revisar cierre').click();
 await shot(leader,'4-cerrar');
 await button(leader,'Confirmar cierre').click();
 await expect(leader.getByText(/Caja cerrada/)).toContainText(/Faltan .*1\.00.*Esperado: .*42\.50/);
 await expect(helper.getByRole('heading',{name:/La caja está cerrada/})).toBeVisible();

 await owner.reload();
 const notices=owner.getByRole('region',{name:'Ventas sin stock registrado'});
 await expect(notices).toContainText('Pan francés');
 await shot(owner,'5-dueno-inicio');
 await button(notices,'Marcar como visto').click();
 await expect(notices).toHaveCount(0);
 await owner.goto('/admin/ventas');
 const shift=owner.getByRole('region',{name:'Turnos de caja'}).locator('details').first();
 await expect(shift.locator('summary')).toContainText(/Faltan/);
 await shift.locator('summary').click();
 await expect(shift).toContainText('Pan francés: quedaron 6, merma 2');
 const voided=owner.locator('details.simple-sale').filter({hasText:'Se cobró dos veces'});
 await expect(voided).toHaveCount(1);
 await shot(owner,'6-dueno-ventas');
});
