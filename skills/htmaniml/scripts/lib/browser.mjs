// Shared by doctor, review and the movie renderer. Building needs none of these.
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';

function engine(){
  for(const req of [createRequire(resolve('package.json')),createRequire(import.meta.url)]){
    try{return req('playwright').chromium}
    catch(error){if(error.code!=='MODULE_NOT_FOUND')throw error}
  }
  throw Error('Automated browser checks need Playwright. In your working project run:\n  npm install -D playwright\n  npx playwright install chromium\nBuilding an offline HTML only needs Node.js.');
}

export async function launchChromium(args=['--use-gl=angle','--use-angle=swiftshader']){
  const chromium=engine();
  const specified=process.env.HTMANIML_CHROMIUM;
  const launch=executablePath=>chromium.launch({headless:true,args,executablePath});
  if(specified){
    const path=resolve(specified);
    if(!existsSync(path))throw Error('HTMANIML_CHROMIUM does not exist: '+path);
    try{return await launch(path)}
    catch(error){throw Error('Cannot launch HTMANIML_CHROMIUM at '+path+'\n'+error.message,{cause:error})}
  }
  try{return await launch()}
  catch(error){
    // A --no-shell Playwright install can still run full Chrome headlessly.
    const missing=/executable doesn't exist|not found at/i.test(error.message);
    const full=chromium.executablePath();
    if(missing&&existsSync(full)){
      try{return await launch(full)}
      catch(cause){throw Error('Could not start the full Chromium executable at '+full+'\n'+cause.message,{cause})}
    }
    const hint=missing?'Run npx playwright install chromium in the same project or set HTMANIML_CHROMIUM to a compatible Chrome or Chromium executable.':
      'Check the host dependencies and the browser launch log below.';
    throw Error('Chromium could not start. '+hint+'\n'+error.message,{cause:error});
  }
}
