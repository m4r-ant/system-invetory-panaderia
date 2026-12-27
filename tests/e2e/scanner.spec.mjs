import {randomInt,randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {ean13,fakeCamera} from './fake-camera.mjs';
import {ensureCashOpen} from './cash-session.mjs';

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
const quantity=(page,name)=>page.getByRole('spinbutton',{name:'Cantidad '+name,exact:true});

test('vendedora escanea QR y código de barras, y confirma la venta',async({page,request,baseURL})=>{
 test.slow(); // First visit compiles the page in development.
 const headers={Origin:new URL(baseURL).origin};
 await expect(await request.post('/api/v1/auth/login',{headers,data:{username:'dueno',password}})).toBeOK();
 const code=ean13('775'+String(randomInt(1e9)).padStart(9,'0')),name='E2E Botella '+code;
 await expect(await request.post('/api/v1/products',{headers:{...headers,'Idempotency-Key':randomUUID()},
  data:{sku:code,name,kind:'merchandise',unit:'botella',areas:['sales'],minStock:1,sellable:true,priceCents:200,initialCount:8}})).toBeOK();

 await ensureCashOpen(request,baseURL,password);
 const camera=await fakeCamera(page);
 await signIn(page,'vendedora','/ventas');
 await page.getByRole('button',{name:'Escanear producto',exact:true}).click();
 await expect(page.getByText(/Apunta la cámara/)).toBeVisible();

 await camera.showQrPan001();
 await expect(quantity(page,'Pan francés')).toHaveValue('1');
 // A label held in front of the camera counts once.
 await page.waitForTimeout(3000);
 await expect(quantity(page,'Pan francés')).toHaveValue('1');

 await camera.showEan(code);
 await expect(quantity(page,name)).toHaveValue('1');
 await camera.clear();
 await page.waitForTimeout(2000);
 await camera.showEan(code);
 await expect(quantity(page,name)).toHaveValue('2');

 await camera.showEan(ean13('999999999999'));
 await expect(page.getByText(/no está registrado para la venta/)).toBeVisible();

 await page.getByRole('button',{name:'Cerrar escáner',exact:true}).click();
 await expect.poll(camera.liveTracks).toBe(0);
 await page.getByRole('combobox',{name:/Medio de pago/}).selectOption('cash');
 await page.getByRole('button',{name:'Confirmar venta',exact:true}).click();
 await expect(page.getByText(/Venta registrada/)).toContainText('4.50');
});

test('el escáner explica cuando no hay permiso de cámara',async({page,request,baseURL})=>{
 await ensureCashOpen(request,baseURL,password);
 await page.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Permission denied','NotAllowedError');};});
 await signIn(page,'vendedora','/ventas');
 await page.getByRole('button',{name:'Escanear producto',exact:true}).click();
 await expect(page.getByText(/No hay permiso para usar la cámara/)).toBeVisible();
});

test('dueño crea una cuenta con contraseña de 5 caracteres y la cuenta puede entrar',async({request,baseURL})=>{
 const headers={Origin:new URL(baseURL).origin},username='e2e'+randomUUID().slice(0,8);
 await expect(await request.post('/api/v1/auth/login',{headers,data:{username:'dueno',password}})).toBeOK();
 const create=value=>request.post('/api/v1/users',{headers,data:{username,name:'E2E',role:'seller',areas:['sales'],password:value}});
 expect((await create('1234')).status()).toBe(400);
 await expect(await create('12345')).toBeOK();
 await expect(await request.post('/api/v1/auth/login',{headers,data:{username,password:'12345'}})).toBeOK();
});

test('el ojito muestra y oculta la contraseña sin borrarla',async({page})=>{
 await page.goto('/login');
 await expect(page.getByRole('button',{name:'Ingresar',exact:true})).toBeEnabled();
 const field=page.getByLabel('Contraseña',{exact:true});
 await field.fill('Prueba1_');
 await expect(field).toHaveAttribute('type','password');
 await page.getByRole('button',{name:'Mostrar contraseña',exact:true}).click();
 await expect(field).toHaveAttribute('type','text');
 await expect(field).toHaveValue('Prueba1_');
 await page.getByRole('button',{name:'Ocultar contraseña',exact:true}).click();
 await expect(field).toHaveAttribute('type','password');
});

test('dueño registra con cámara y a mano, y solo la vendedora los vende',async({browser,baseURL})=>{
 test.slow();
 const code=ean13('776'+String(randomInt(1e9)).padStart(9,'0')),second=ean13('777'+String(randomInt(1e9)).padStart(9,'0'));
 const drink='E2E Jugo '+code,bread='E2E Pan '+code;
 const owner=await (await browser.newContext({baseURL})).newPage(),camera=await fakeCamera(owner);
 await signIn(owner,'dueno','/admin');
 await expect(owner.getByRole('link',{name:/Registrar venta|Nueva venta/})).toHaveCount(0);
 expect((await owner.request.get('/admin/ventas/nueva')).status()).toBe(404);
 await owner.getByRole('navigation',{name:'Navegación principal'}).getByRole('link',{name:'Registrar productos',exact:true}).click();

 const scan=async(value,button='Escanear código')=>{
  await camera.clear();
  await owner.getByRole('button',{name:button,exact:true}).click();
  await expect(owner.getByText(/Apunta la cámara/)).toBeVisible();
  await camera.showEan(value);
 };
 await scan(code);
 await expect(owner.getByRole('heading',{name:'Código '+code,exact:true})).toBeVisible();
 await expect.poll(camera.liveTracks).toBe(0);
 await owner.getByLabel('Nombre',{exact:true}).fill(drink);
 await owner.getByLabel('Precio de venta (S/)',{exact:true}).fill('3,50');
 await owner.getByLabel('¿Cuántos hay ahora?',{exact:true}).fill('5');
 await owner.getByRole('button',{name:'Registrar producto',exact:true}).click();
 await expect(owner.getByText('Producto registrado.',{exact:true})).toBeVisible();

 await scan(code);
 await expect(owner.getByText(drink+' ya está registrado con el código '+code+'.')).toBeVisible();

 await scan(second,'Escanear otro código');
 await owner.getByRole('button',{name:'Ya está en mi inventario',exact:true}).click();
 await owner.getByRole('combobox',{name:/^Producto/}).selectOption({label:'Gaseosa · BOD-002'});
 await owner.getByRole('button',{name:'Guardar código',exact:true}).click();
 await expect(owner.getByText(/Código guardado/)).toBeVisible();

 await owner.getByRole('button',{name:'A mano, sin código',exact:true}).click();
 await owner.getByLabel('Nombre',{exact:true}).fill(bread);
 await owner.getByLabel('Precio de venta (S/)',{exact:true}).fill('0.60');
 await owner.getByRole('button',{name:'Registrar producto',exact:true}).click();
 await expect(owner.getByText('Producto registrado.',{exact:true})).toBeVisible();

 const setup=await browser.newContext({baseURL});await ensureCashOpen(setup.request,baseURL,password);
 const seller=await (await browser.newContext({baseURL})).newPage(),reader=await fakeCamera(seller);
 await signIn(seller,'vendedora','/ventas');
 await seller.getByRole('button',{name:'Escanear producto',exact:true}).click();
 await expect(seller.getByText(/Apunta la cámara/)).toBeVisible();
 await reader.showEan(code);
 await expect(quantity(seller,drink)).toHaveValue('1');
 await reader.showEan(second);
 await expect(quantity(seller,'Gaseosa')).toHaveValue('1');
 await quantity(seller,bread).fill('2');
 await seller.getByRole('combobox',{name:/Medio de pago/}).selectOption('cash');
 await seller.getByRole('button',{name:'Confirmar venta',exact:true}).click();
 await expect(seller.getByText(/Venta registrada/)).toContainText('7.70');
});
