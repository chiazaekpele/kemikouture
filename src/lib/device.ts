// Turns a browser's user-agent string into a short description a shop owner
// can read, e.g. "iPhone · iOS 15.8 · Safari" or "Tecno KA7 · Android 8.1 · Chrome 90 · in Instagram".

const IN_APP: [RegExp, string][] = [
  [/Instagram/i, "Instagram"],
  [/FBAN|FBAV|FB_IAB/i, "Facebook"],
  [/WhatsApp/i, "WhatsApp"],
  [/TikTok|musical_ly|BytedanceWebview/i, "TikTok"],
  [/Snapchat/i, "Snapchat"],
  [/Twitter/i, "X"],
];

// First match wins, so the browsers that also say "Chrome" or "Safari" come first.
const BROWSERS: [RegExp, string][] = [
  [/Opera Mini\/(\d+)/, "Opera Mini"],
  [/OPR\/(\d+)/, "Opera"],
  [/SamsungBrowser\/(\d+)/, "Samsung Internet"],
  [/UCBrowser\/(\d+)/, "UC Browser"],
  [/Edg(?:A|iOS)?\/(\d+)/, "Edge"],
  [/(?:CriOS|Chrome)\/(\d+)/, "Chrome"],
  [/(?:FxiOS|Firefox)\/(\d+)/, "Firefox"],
  [/Version\/(\d+(?:\.\d+)?).*Safari/, "Safari"],
];

export function describeDevice(ua: string) {
  const parts: string[] = [];
  const ios = ua.match(/(iPhone|iPad|iPod).*?OS (\d+)_(\d+)/);
  const android = ua.match(/Android (\d+(?:\.\d+)?)[\d.]*((?:;[^;)]*)*)\)/);
  if (ios) parts.push(ios[1], `iOS ${ios[2]}.${ios[3]}`);
  else if (android) {
    // The model is the last part before ")", minus "Build/…"; newer Chrome hides it behind "K".
    const model = android[2]
      .split(";")
      .map((p) => p.replace(/\s*Build\/.*$/, "").trim())
      .filter((p) => p && p !== "wv" && !/^[a-z]{2}[-_][A-Z]{2}$/.test(p) && p !== "U")
      .pop();
    parts.push(!model || model === "K" ? "Android phone" : model, `Android ${android[1]}`);
  }
  else if (/Windows/.test(ua)) parts.push("Windows");
  else if (/Mac OS X/.test(ua)) parts.push("Mac");
  else if (/Linux/.test(ua)) parts.push("Linux");

  const browser = BROWSERS.map(([re, name]) => {
    const m = ua.match(re);
    return m ? `${name} ${m[1]}` : null;
  }).find(Boolean);
  if (browser) parts.push(browser);
  const app = IN_APP.find(([re]) => re.test(ua));
  if (app) parts.push(`in ${app[1]}`);
  return parts.join(" · ") || "Unknown device";
}
