"use client";

import { useState } from "react";
import { Header } from "@/components/Header";
import { StatusBar } from "@/components/StatusBar";
import { ThreatScanner } from "@/components/ThreatScanner";
import { ProtectedSwap } from "@/components/ProtectedSwap";
import { AttackSimulator } from "@/components/AttackSimulator";

export default function Home() {
  const [activeTab, setActiveTab] = useState("scanner");

  return (
    <div className="min-h-screen pb-8">
      <Header activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Scanline overlay */}
      <div className="fixed inset-0 scanline z-40 pointer-events-none" />

      <main className="max-w-[1600px] mx-auto px-4 pt-6 pb-12">
        {activeTab === "scanner" && <ThreatScanner />}
        {activeTab === "swap" && <ProtectedSwap />}
        {activeTab === "simulator" && <AttackSimulator />}
      </main>

      <StatusBar />
    </div>
  );
}
