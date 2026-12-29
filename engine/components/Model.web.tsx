import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { getBody, type Body } from "@/lib/body";

export const MODEL = { width: 820, height: 1300 };

/** Someone in 3D. The body lives on when they leave, so coming back takes no time. */
export default function Model({ file, face, talking }: { file: number | string; face?: string; talking: boolean }) {
  const room = useRef<View>(null);
  const [body, setBody] = useState<Body | null>(null);

  useEffect(() => {
    let here = true;
    let shown: Body | null = null;
    getBody(String(file)).then(
      (found) => {
        if (!here) return;
        shown = found;
        found.enter(room.current as unknown as HTMLElement);
        setBody(found);
      },
      (error) => console.error("The 3D model could not be opened.", error)
    );
    return () => {
      here = false;
      shown?.leave();
    };
  }, [file]);
  useEffect(() => body?.set({ face, talking }), [body, face, talking]);

  return <View ref={room} style={{ width: "100%", height: "100%", opacity: body ? 1 : 0 }} />;
}
