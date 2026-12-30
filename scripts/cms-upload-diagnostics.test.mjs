import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const dir=mkdtempSync(join(tmpdir(),"cms-diag-"));
try {
 const file=join(dir,"input");
 for(const [input,expected] of [["Authentication error [code: 10000] SECRET_SENTINEL","authentication"],["Forbidden SECRET_SENTINEL","permission"],["ECONNRESET SECRET_SENTINEL","network"],["SECRET_SENTINEL","unknown"]]) {
 writeFileSync(file,input); const output=execFileSync(process.execPath,["scripts/cms-upload-diagnostics.mjs",file],{encoding:"utf8"}); assert.ok(output.includes("Diagnostic categories: "+expected)); assert.ok(!output.includes("SECRET_SENTINEL")); if(input.includes("10000")) assert.ok(output.includes("Provider error codes: 10000"));
 }
 const debug=join(dir,"debug.log");
 writeFileSync(file,"SECRET_SENTINEL");
 writeFileSync(debug,"POST /workers/scripts/example/assets-upload-session Forbidden [code: 10000] SECRET_SENTINEL");
 const combined=execFileSync(process.execPath,["scripts/cms-upload-diagnostics.mjs",file,debug],{encoding:"utf8"});
 assert.ok(combined.includes("Diagnostic sources available: 2/2"));
 assert.ok(combined.includes("Diagnostic categories: permission"));
 assert.ok(combined.includes("Diagnostic stage markers: asset-session"));
 assert.ok(!combined.includes("SECRET_SENTINEL"));
 assert.ok(!combined.includes("/workers/scripts/example"));
 const missing=execFileSync(process.execPath,["scripts/cms-upload-diagnostics.mjs",file,join(dir,"missing")],{encoding:"utf8"});
 assert.ok(missing.includes("Diagnostic sources available: 1/2"));
 console.log("Upload diagnostic synthetic cases PASS");
} finally {rmSync(dir,{recursive:true,force:true})}
