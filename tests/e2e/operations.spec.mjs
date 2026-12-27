import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {ensureCashOpen} from './cash-session.mjs';

const password=process.env.BAKERY_E2E_PASSWORD;

async function createProduct(request,baseURL){
 const headers={Origin:new URL(baseURL).origin};
 const login=await request.post('/api/v1/auth/login',{headers,data:{username:'dueno',password}});
 await expect(login).toBeOK();
 const code=randomUUID().slice(0,8).toUpperCase();
 const name='E2E Bodega '+code;
 const product=await request.post('/api/v1/products',{
  headers:{...headers,'Idempotency-Key':randomUUID()},
  data:{sku:'E2E-'+code,name,kind:'merchandise',unit:'unidad',areas:['sales'],minStock:1,
   sellable:true,priceCents:230,initialCount:8}
 });
 await expect(product).toBeOK();
 return name;
}

async function signIn(page,username,home){
 await page.goto('/login');
 const submit=page.getByRole('button',{name:'Ingresar',exact:true});
 await expect(submit).toBeEnabled();
 await page.getByRole('textbox',{name:'Usuario o correo',exact:true}).fill(username);
 await page.getByLabel('Contraseña',{exact:true}).fill(password);
 await submit.click();
 await expect(page).toHaveURL(new RegExp(home+'$'));
}

function productCard(page,name){
 return page.locator('.product-card').filter({has:page.getByRole('heading',{name,exact:true})});
}

test('vendedora confirma una venta por Yape y ve el descuento de stock',async({page,request,baseURL})=>{
 const name=await createProduct(request,baseURL);
 await ensureCashOpen(request,baseURL,password);
 await signIn(page,'vendedora','/ventas');
 const card=productCard(page,name);
 await expect(card.getByText('8 unidad registrados',{exact:true})).toBeVisible();
 await card.getByRole('spinbutton',{name:'Cantidad '+name,exact:true}).fill('2');
 const payment=page.getByRole('combobox',{name:/Medio de pago/});
 await payment.selectOption('yape');
 await page.getByRole('button',{name:'Confirmar venta',exact:true}).click();
 await expect(card.getByText('6 unidad registrados',{exact:true})).toBeVisible();
 await expect(payment).toHaveValue('');
 await expect(page.getByRole('button',{name:'Confirmar venta',exact:true})).toBeDisabled();
 await page.getByRole('link',{name:'Mis registros',exact:true}).click();
 const sale=page.locator('details.simple-sale').filter({hasText:name});
 await sale.locator('summary').first().click();
 await expect(sale.getByText(/2 × E2E Bodega/)).toContainText('4.60');
 await expect(sale.locator('summary').first()).toContainText('Yape');
});

test('dueño recibe mercadería y el saldo persiste al recargar',async({page,request,baseURL})=>{
 const name=await createProduct(request,baseURL);
 await signIn(page,'dueno','/admin');
 await page.getByRole('link',{name:/Registrar productos recibidos/}).click();
 const card=productCard(page,name);
 await expect(card.getByText('8 unidad registrados',{exact:true})).toBeVisible();
 await card.getByRole('spinbutton',{name:'Cantidad '+name,exact:true}).fill('3');
 await page.getByRole('button',{name:'Confirmar registro',exact:true}).click();
 await expect(card.getByText('11 unidad registrados',{exact:true})).toBeVisible();
 await page.reload();
 await expect(card.getByText('11 unidad registrados',{exact:true})).toBeVisible();
});

test('dueño corrige un conteo físico y puede consultar el motivo',async({page,request,baseURL})=>{
 const name=await createProduct(request,baseURL);
 await signIn(page,'dueno','/admin');
 await page.getByRole('navigation',{name:'Navegación principal'}).getByRole('link',{name:'Inventario',exact:true}).click();
 await page.getByRole('button',{name:name+' 8 unidad Cantidad registrada',exact:true}).click();
 await page.getByRole('button',{name:'Contar productos',exact:true}).click();
 await page.getByRole('spinbutton',{name:'Cantidad (unidad)',exact:true}).fill('6');
 const reason='E2E conteo de '+name;
 await page.getByRole('textbox',{name:'Motivo de la revisión',exact:true}).fill(reason);
 await page.getByRole('button',{name:'Guardar',exact:true}).click();
 await expect(page.getByRole('button',{name:name+' 6 unidad Cantidad registrada',exact:true})).toBeVisible();
 await page.getByRole('navigation',{name:'Navegación principal'}).getByRole('link',{name:'Configuración',exact:true}).click();
 await page.getByRole('link',{name:/Revisar cantidades/}).click();
 const count=page.locator('.line').filter({hasText:reason});
 await expect(count).toContainText('anterior 8');
 await expect(count.getByText('6',{exact:true})).toBeVisible();
});

test('dueño crea una categoría y la vendedora filtra con ella',async({browser,request,baseURL})=>{
 test.slow();
 const name=await createProduct(request,baseURL),category='Lácteos '+randomUUID().slice(0,4);
 const owner=await (await browser.newContext({baseURL})).newPage();
 await signIn(owner,'dueno','/admin');
 await owner.goto('/admin/catalogo');
 await owner.getByLabel('Nombre de la categoría',{exact:true}).fill(category);
 await owner.getByRole('button',{name:'Guardar categoría',exact:true}).click();
 await expect(owner.getByText('Categoría guardada.',{exact:true})).toBeVisible();
 await owner.getByRole('combobox',{name:'Categoría de '+name,exact:true}).selectOption({label:category});
 await expect(owner.getByText('Categoría del producto actualizada.',{exact:true})).toBeVisible();
 if(process.env.BAKERY_E2E_SHOTS)await owner.screenshot({path:process.env.BAKERY_E2E_SHOTS+'/9-categorias.png',fullPage:true});
 await ensureCashOpen(request,baseURL,password);
 const seller=await (await browser.newContext({baseURL})).newPage();
 await signIn(seller,'vendedora','/ventas');
 await seller.getByRole('button',{name:category,exact:true}).click();
 await expect(seller.locator('.product-card')).toHaveCount(1);
 await expect(productCard(seller,name)).toBeVisible();
});
