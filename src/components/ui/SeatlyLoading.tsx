"use client";

import React from "react";

interface SeatlyLoadingProps {
  fullScreen?: boolean;
}

export default function SeatlyLoading({
  fullScreen = true,
}: SeatlyLoadingProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center select-none ${
        fullScreen
          ? "fixed inset-0 z-[9999] bg-neutral-950/95 backdrop-blur-xl"
          : "w-full min-h-[60vh] flex items-center justify-center bg-transparent"
      }`}
      aria-label="Loading Seatly"
      role="status"
    >
      <h2 className="sr-only">Loading Seatly</h2>

      {/* 1. Center Container with Glowing Ambient Aura */}
      <div className="relative flex flex-col items-center justify-center">
        {/* Soft Radial Ambient Glow */}
        <div className="absolute w-72 h-72 rounded-full bg-gradient-to-tr from-[#FF7A59]/25 via-[#7C3AED]/25 to-[#38BDF8]/25 blur-3xl pointer-events-none animate-seatly-glow" />

        {/* 2. Logo Mark & Seatly Brand Name */}
        <div className="relative z-10 flex items-center gap-3.5 sm:gap-4.5 p-4">
          
          {/* S Logo Squircle */}
          <div className="relative group flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl sm:rounded-3xl bg-[#111115] border border-white/10 shadow-[0_10px_35px_rgba(0,0,0,0.6)]">
            {/* Subtle inner highlight */}
            <div className="absolute inset-0 rounded-2xl sm:rounded-3xl bg-gradient-to-b from-white/10 to-transparent pointer-events-none" />

            <svg
              className="w-8 h-8 sm:w-9 sm:h-9"
              viewBox="0 0 32 32"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <linearGradient
                  id="seatly-loading-s-grad"
                  x1="6"
                  y1="4"
                  x2="26"
                  y2="28"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0%" stopColor="#FF7A59" />
                  <stop offset="50%" stopColor="#A855F7" />
                  <stop offset="100%" stopColor="#6366F1" />
                </linearGradient>
                <filter id="glow-s" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="1.5" result="blur" />
                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
              </defs>

              {/* Ghost base path for subtle depth */}
              <path
                d="M22 9C22 6.23858 19.7614 4 17 4H12C8.68629 4 6 6.68629 6 10C6 13.3137 8.68629 16 12 16H20C23.3137 16 26 18.6863 26 22C26 25.3137 23.3137 28 20 28H15C12.2386 28 10 25.7614 10 23"
                stroke="url(#seatly-loading-s-grad)"
                strokeWidth="4.6"
                strokeLinecap="round"
                opacity="0.25"
              />

              {/* Animated drawing & shimmering stroke path */}
              <path
                d="M22 9C22 6.23858 19.7614 4 17 4H12C8.68629 4 6 6.68629 6 10C6 13.3137 8.68629 16 12 16H20C23.3137 16 26 18.6863 26 22C26 25.3137 23.3137 28 20 28H15C12.2386 28 10 25.7614 10 23"
                stroke="url(#seatly-loading-s-grad)"
                strokeWidth="4.6"
                strokeLinecap="round"
                className="animate-seatly-dash"
                filter="url(#glow-s)"
              />
            </svg>
          </div>

          {/* Seatly Text: Sea [sky blue] + t [silver] + ly [orange] */}
          <div className="flex items-baseline font-black tracking-tight text-3xl sm:text-4xl leading-none">
            <span className="text-[#38BDF8] drop-shadow-[0_0_20px_rgba(56,189,248,0.5)]">
              Sea
            </span>
            <span className="text-[#D1D5DB] drop-shadow-[0_0_10px_rgba(209,213,219,0.2)]">
              t
            </span>
            <span className="text-[#FB923C] drop-shadow-[0_0_20px_rgba(251,146,60,0.5)]">
              ly
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
