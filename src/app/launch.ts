const launchedKey = "babysteps-launched";
const holdMs = 1100;
const leaveMs = 240;

let finished = false;

function alreadyLaunched() {
  try {
    return localStorage.getItem(launchedKey) !== null;
  } catch {
    return false;
  }
}

function rememberLaunch() {
  try {
    localStorage.setItem(launchedKey, "1");
  } catch {
    // Without storage the intro may play again, which is harmless.
  }
}

function markIsVisible(launch: HTMLElement) {
  const mark = launch.querySelector(".launch__mark");
  return !!mark && Number(getComputedStyle(mark).opacity) > 0.01;
}

function leave(launch: HTMLElement) {
  launch.classList.add("is-leaving");
  window.setTimeout(() => launch.remove(), leaveMs);
}

/** Uncovers the app. The mark only fades out when a slow load made it visible. */
export function endLaunch() {
  const launch = document.getElementById("launch");
  if (finished || !launch) return;
  finished = true;
  if (markIsVisible(launch)) leave(launch);
  else launch.remove();
}

/** Plays the intro once, on the first visit. Any key or pointer press ends it at once. */
export function playLaunch() {
  const launch = document.getElementById("launch");
  if (finished || !launch) return;
  if (alreadyLaunched() || document.hidden) {
    endLaunch();
    return;
  }

  finished = true;
  rememberLaunch();
  const app = document.getElementById("root");
  // A mark that is already on screen stays put; only the words join it.
  if (markIsVisible(launch)) launch.classList.add("is-seen");
  launch.classList.add("is-playing");
  app?.setAttribute("inert", "");

  const timer = window.setTimeout(stop, holdMs);
  window.addEventListener("keydown", stop, true);
  window.addEventListener("pointerdown", stop, true);

  function stop() {
    window.clearTimeout(timer);
    window.removeEventListener("keydown", stop, true);
    window.removeEventListener("pointerdown", stop, true);
    app?.removeAttribute("inert");
    if (launch) leave(launch);
  }
}
