import React from "react";
import { RefreshControl, RefreshControlProps } from "react-native";
import { palette } from "../theme/palette";

interface PullToRefreshProps extends Omit<RefreshControlProps, "progressBackgroundColor"> {
  progressBackgroundColor?: string;
}

export function PullToRefresh({
  progressBackgroundColor = palette.bg,
  tintColor = palette.textMuted,
  ...props
}: PullToRefreshProps) {
  return (
    <RefreshControl
      {...props}
      tintColor={tintColor}
      progressBackgroundColor={progressBackgroundColor}
    />
  );
}
