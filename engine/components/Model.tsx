import React from "react";

/** The shape of the frame a 3D body stands in. */
export const MODEL = { width: 820, height: 1300 };

/** 3D bodies only move in the browser so far. A phone uses the pictures taken of them: node sora.ts faces. */
export default function Model(_: { file: number | string; face?: string; talking: boolean }): React.ReactElement | null {
  return null;
}
