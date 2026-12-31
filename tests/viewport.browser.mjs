import {chromium} from 'playwright';
import {runViewportTests} from './viewport.mjs';
runViewportTests(chromium,{args:['--use-gl=angle','--use-angle=swiftshader']});
