import React from "react";
import { Composition } from "remotion";
import { CherryMineShort, CHERRY_MINE_FRAMES } from "./videos/cherry-mine/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="CherryMineShort" component={CherryMineShort} durationInFrames={CHERRY_MINE_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
