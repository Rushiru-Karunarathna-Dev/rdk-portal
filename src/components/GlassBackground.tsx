import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { COLORS } from "../lib/theme";

/**
 * Ambient deep-navy + luminous cyan/blue/indigo backdrop that sits behind
 * every frosted-glass card, top bar, and floating bottom dock.
 */
export function GlassBackground() {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bg }]}>
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 400 860">
        <Defs>
          <RadialGradient id="orbTopCyan" cx="15%" cy="10%" rx="58%" ry="34%">
            <Stop offset="0%" stopColor="#06b6d4" stopOpacity="0.28" />
            <Stop offset="55%" stopColor="#0284c7" stopOpacity="0.09" />
            <Stop offset="100%" stopColor="#040914" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="orbMidBlue" cx="88%" cy="42%" rx="55%" ry="30%">
            <Stop offset="0%" stopColor="#2563eb" stopOpacity="0.24" />
            <Stop offset="60%" stopColor="#1d4ed8" stopOpacity="0.07" />
            <Stop offset="100%" stopColor="#040914" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="orbBottomTeal" cx="25%" cy="86%" rx="60%" ry="32%">
            <Stop offset="0%" stopColor="#0891b2" stopOpacity="0.22" />
            <Stop offset="60%" stopColor="#0e7490" stopOpacity="0.06" />
            <Stop offset="100%" stopColor="#040914" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="orbBottomIndigo" cx="85%" cy="92%" rx="48%" ry="24%">
            <Stop offset="0%" stopColor="#4f46e5" stopOpacity="0.20" />
            <Stop offset="100%" stopColor="#040914" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="400" height="860" fill="url(#orbTopCyan)" />
        <Rect x="0" y="0" width="400" height="860" fill="url(#orbMidBlue)" />
        <Rect x="0" y="0" width="400" height="860" fill="url(#orbBottomTeal)" />
        <Rect x="0" y="0" width="400" height="860" fill="url(#orbBottomIndigo)" />
      </Svg>
    </View>
  );
}
