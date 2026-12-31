import {webkit} from 'playwright';
import {runViewportTests} from './viewport.mjs';
runViewportTests(webkit,process.env.MOTION_WEBKIT_PATH?{executablePath:process.env.MOTION_WEBKIT_PATH}:{});
