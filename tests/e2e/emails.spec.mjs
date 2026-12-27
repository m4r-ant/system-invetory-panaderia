import {expect,test} from '@playwright/test';

const password=process.env.BAKERY_E2E_PASSWORD;
test.use({actionTimeout:15_000});
const button=(page,name)=>page.getByRole('button',{name,exact:true});
async function signIn(page,username,home,pass=password){
 await page.goto('/login');
 await expect(button(page,'Ingresar')).toBeEnabled();
 await page.getByRole('textbox',{name:'Usuario o correo',exact:true}).fill(username);
 await page.getByLabel('Contraseña',{exact:true}).fill(pass);
 await button(page,'Ingresar').click();
 await expect(page).toHaveURL(new RegExp(home+'$'));
}

test('el dueño registra un correo, la persona lo confirma y recupera su contraseña',async({browser,baseURL})=>{
 test.slow();
 const phone={baseURL,viewport:{width:390,height:844}};
 const open=async options=>(await browser.newContext(options)).newPage();
 const shot=async(page,name)=>{if(process.env.BAKERY_E2E_SHOTS)await page.screenshot({path:process.env.BAKERY_E2E_SHOTS+'/c'+name+'.png',fullPage:true});};
 const owner=await open({baseURL}),worker=await open(phone);
 await signIn(owner,'dueno','/admin');
 await owner.goto('/admin/configuracion');
 await owner.getByRole('link',{name:/Correos de las cuentas/}).click();
 const row=owner.getByRole('form',{name:'Correo de Pastelero demo',exact:true});
 await expect(row).toContainText('Sin correo');
 await row.getByLabel('Correo',{exact:true}).fill('pastelero@example.test');
 await button(row,'Guardar').click();
 await expect(owner.getByText(/Correo registrado/)).toBeVisible();
 await expect(row).toContainText('Falta confirmar');
 const mailbox=owner.getByRole('region',{name:'Buzón de prueba'});
 const readCode=async subject=>{const mail=mailbox.locator('details').filter({hasText:subject}).first();await mail.locator('summary').click();return (await mail.locator('.test-mail-body').innerText()).match(/\d{6}/)[0];};
 const code=await readCode('Confirma tu correo');
 await shot(owner,'1-correos');

 await signIn(worker,'pastelero','/pasteleria');
 await worker.getByRole('link',{name:/Confirma tu correo/}).click();
 const code6=worker.getByLabel(/^Código de 6 números/);
 await code6.fill(code==='000000'?'111111':'000000');
 await button(worker,'Confirmar correo').click();
 await expect(worker.getByText(/El código no es correcto/)).toBeVisible();
 await code6.fill(code);
 await shot(worker,'2-confirmar');
 await button(worker,'Confirmar correo').click();
 await expect(worker.getByText('Confirmado',{exact:true})).toBeVisible();

 const visitor=await open(phone);
 await visitor.goto('/login');
 await shot(visitor,'3-login');
 await visitor.getByRole('link',{name:'Olvidé mi contraseña',exact:true}).click();
 await expect(button(visitor,'Enviar código')).toBeEnabled();
 await visitor.getByLabel('Usuario o correo',{exact:true}).fill('pastelero');
 await button(visitor,'Enviar código').click();
 await expect(visitor.getByLabel('Contraseña nueva',{exact:true})).toBeVisible();
 await expect(async()=>{await owner.reload();await expect(mailbox.getByText('Recupera tu contraseña')).toBeVisible({timeout:3000});}).toPass();
 await visitor.getByLabel('Código de 6 números',{exact:true}).fill(await readCode('Recupera tu contraseña'));
 await visitor.getByLabel('Contraseña nueva',{exact:true}).fill('dulce7');
 await shot(visitor,'4-recuperar');
 await button(visitor,'Cambiar contraseña').click();
 await expect(visitor.getByText(/Tu contraseña cambió/)).toBeVisible();
 await signIn(visitor,'pastelero','/pasteleria','dulce7');
 await worker.reload();
 await expect(worker).toHaveURL(/\/login$/);
});
