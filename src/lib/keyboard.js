import { useEffect, useRef, useState } from "react";
import { Dimensions, Keyboard, Platform, TextInput, View } from "react-native";

const SHOW = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
const HIDE = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
const GAP = 24;

export function useKeyboardHeight() {
  const [h, setH] = useState(0);
  useEffect(() => {
    const s = Keyboard.addListener(SHOW, (e) => setH(e?.endCoordinates?.height ?? 0));
    const d = Keyboard.addListener(HIDE, () => setH(0));
    return () => {
      s.remove();
      d.remove();
    };
  }, []);
  return h;
}

export function KeyboardInset({ children, style }) {
  const h = useKeyboardHeight();
  return <View style={[{ flex: 1, paddingBottom: Platform.OS === "android" ? h : 0 }, style]}>{children}</View>;
}

function focusedInput() {
  try {
    return TextInput.State.currentlyFocusedInput?.() ?? null;
  } catch {
    return null;
  }
}

export function useKeyboardScroll(userOnScroll) {
  const ref = useRef(null);
  const offset = useRef(0);
  const kbTop = useRef(null);

  useEffect(() => {
    const bringIntoView = () => {
      const input = focusedInput();
      const list = ref.current;
      if (!input || !list || kbTop.current == null || typeof input.measureInWindow !== "function") return;
      input.measureInWindow((_x, y, _w, height) => {
        if (!Number.isFinite(y) || !height) return;
        const limit = kbTop.current - GAP;
        const bottom = y + Math.min(height, 160); 
        let delta = 0;
        if (bottom > limit) delta = bottom - limit;
        else if (y < 90) delta = y - 90; 
        if (Math.abs(delta) < 4) return;
        const y2 = Math.max(0, offset.current + delta);
        if (typeof list.scrollToOffset === "function") list.scrollToOffset({ offset: y2, animated: true });
        else list.scrollTo?.({ y: y2, animated: true });
      });
    };
    let timer = null;
    let poll = null;
    let last = null;
    const stopPoll = () => {
      if (poll) clearInterval(poll);
      poll = null;
    };
    const s = Keyboard.addListener(SHOW, (e) => {
      const top = e?.endCoordinates?.screenY;
      kbTop.current = Number.isFinite(top) && top > 0 ? top : Dimensions.get("window").height - (e?.endCoordinates?.height ?? 0);
      last = focusedInput();
      clearTimeout(timer);
      timer = setTimeout(bringIntoView, Platform.OS === "android" ? 90 : 30);
      stopPoll();
      poll = setInterval(() => {
        const cur = focusedInput();
        if (cur && cur !== last) {
          last = cur;
          bringIntoView();
        }
      }, 300);
    });
    const d = Keyboard.addListener(HIDE, () => {
      kbTop.current = null;
      last = null;
      stopPoll();
    });
    return () => {
      s.remove();
      d.remove();
      clearTimeout(timer);
      stopPoll();
    };
  }, []);

  const onScroll = (e) => {
    offset.current = e.nativeEvent.contentOffset.y;
    userOnScroll?.(e);
  };
  return { ref, onScroll, scrollEventThrottle: 16, keyboardShouldPersistTaps: "handled" };
}
