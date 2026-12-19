"use client";
import React from "react";

type Props = {
  title?: string;
  data: number[]; // values aligned to labels
  labels: string[]; // human-readable (e.g., YYYY-MM-DD)
  height?: number; // px
};

export default function BarChart({ title, data, labels, height = 160 }: Props) {
  const max = Math.max(1, ...data);
  return (
    <div className="w-full">
      {title ? (
        <div className="mb-2 text-sm font-medium text-gray-700">{title}</div>
      ) : null}
      <div
        className="flex items-end gap-1 border border-gray-200 rounded-lg bg-white p-2"
        style={{ height }}
      >
        {data.map((v, i) => {
          const h = Math.round((v / max) * (height - 28));
          return (
            <div key={i} className="flex-1 flex flex-col items-center">
              <div
                className="w-full rounded-t bg-gray-900/80"
                style={{ height: `${h}px` }}
                title={`${labels[i] || ''}: ${v}`}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-[10px] text-gray-500">
        <span>{labels[0]}</span>
        <span>{labels[labels.length - 1]}</span>
      </div>
    </div>
  );
}