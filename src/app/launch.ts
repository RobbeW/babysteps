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

/** Uncovers the app. An intro that index.html started finishes first; otherwise the mark only fades out when a slow load made it visible. */
export function endLaunch() {
  const launch = document.getElementById("launch");
  if (finished || !launch) return;
  if (launch.dataset.startedAt) {
    holdIntro(launch);
    return;
  }
  finished = true;
  if (markIsVisible(launch)) leave(launch);
  else launch.remove();
}

/** Plays the intro on the first visit. From the home screen, index.html already started it on opening. */
export function playLaunch() {
  const launch = document.getElementById("launch");
  if (finished || !launch) return;
  if (launch.dataset.startedAt || alreadyLaunched() || document.hidden) {
    endLaunch();
    return;
  }

  // A mark that is already on screen stays put; only the words join it.
  if (markIsVisible(launch)) launch.classList.add("is-seen");
  launch.classList.add("is-playing");
  holdIntro(launch);
}

/** Keeps the intro up for the rest of its time, counted from its first frame. Any key or pointer press ends it at once. */
function holdIntro(launch: HTMLElement) {
  finished = true;
  rememberLaunch();
  const app = document.getElementById("root");
  app?.setAttribute("inert", "");

  let timer: number | undefined;
  const frame = window.requestAnimationFrame((now) => {
    const startedAt = Number(launch.dataset.startedAt) || now;
    timer = window.setTimeout(stop, Math.max(0, holdMs - (now - startedAt)));
  });
  window.addEventListener("keydown", stop, true);
  window.addEventListener("pointerdown", stop, true);

  function stop() {
    window.cancelAnimationFrame(frame);
    window.clearTimeout(timer);
    window.removeEventListener("keydown", stop, true);
    window.removeEventListener("pointerdown", stop, true);
    app?.removeAttribute("inert");
    leave(launch);
  }
}
