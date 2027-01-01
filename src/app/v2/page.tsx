import type { Metadata } from "next";
import BetterMeV2App from "@/components/v2/BetterMeV2App";

export const metadata: Metadata = {
  title: "betterme v2 — 홈트 운동 가이드 & 세트 기록",
  description:
    "홈트·맨몸·덤벨 운동 가이드, 실시간 세트 기록, 휴식 타이머, 근육 바디맵, 근력 티어를 함께 제공하는 betterme v2 프리뷰",
  alternates: {
    canonical: "/v2",
  },
};

export default function V2Page() {
  return <BetterMeV2App />;
}
