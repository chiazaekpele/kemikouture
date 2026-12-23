"use client";

import { useEffect } from "react";

// Tells the watchdog script (below) that the site's code started in this browser.
export function BootMark() {
  useEffect(() => {
    (window as Window & { __jjBooted?: boolean }).__jjBooted = true;
  }, []);
  return null;
}

/*
 * Runs before anything else, in old-style JavaScript that even very old phones
 * understand, so it still works where the site's own code can't. It reports a
 * script error, or the site's code not having started 8 seconds after the page
 * loaded, once per page, to /api/client-report (Admin → Site health).
 * Cross-origin "Script error." messages (browser extensions) are ignored.
 */
export const WATCHDOG = `(function(){var s={};function send(k,m){if(s[k])return;s[k]=1;try{var b=JSON.stringify({kind:k,message:String(m).slice(0,500),page:location.pathname});if(navigator.sendBeacon){navigator.sendBeacon("/api/client-report",b)}else{var x=new XMLHttpRequest();x.open("POST","/api/client-report");x.send(b)}}catch(e){}}
window.addEventListener("error",function(e){if(!e||!e.message||e.message==="Script error.")return;send("error",e.message+(e.filename?" @ "+String(e.filename).split("/").pop()+":"+e.lineno:""))});
window.addEventListener("load",function(){setTimeout(function(){if(!window.__jjBooted)send("boot","The site's code had not started 8 seconds after the page loaded.")},8000)})})();`;
