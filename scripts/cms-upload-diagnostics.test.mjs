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
 console.log("Upload diagnostic synthetic cases PASS");
} finally {rmSync(dir,{recursive:true,force:true})}
