import { useEffect, useState, type RefObject } from "react";

/**
 * Shows an element full screen. Where the browser can't do that (iPhone Safari,
 * some embedded frames), `isFullScreen` still turns on so the page can hide its
 * controls, and Escape still turns it off.
 */
export function useFullScreen(target: RefObject<HTMLElement | null>) {
  const [isFullScreen, setIsFullScreen] = useState(false);

  useEffect(() => {
    // The browser can also exit by itself, such as with Escape or a system gesture.
    const sync = () => setIsFullScreen(document.fullscreenElement === target.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, [target]);

  function exit() {
    setIsFullScreen(false);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }

  useEffect(() => {
    if (!isFullScreen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") exit();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isFullScreen]);

  function enter() {
    setIsFullScreen(true);
    target.current?.requestFullscreen?.().catch(() => {});
  }

  return { isFullScreen, enter, exit };
}
