import type { SVGProps } from "react";

const paths: Record<string, string> = {
  grid: "<rect x=3 y=3 width=7 height=7 rx=1/><rect x=14 y=3 width=7 height=7 rx=1/><rect x=3 y=14 width=7 height=7 rx=1/><rect x=14 y=14 width=7 height=7 rx=1/>",
  flag: "<path d='M5 21V4'/><path d='M5 4h12l-2 4 2 4H5'/>",
  bookmark: "<path d='M6 3h12v18l-6-4-6 4z'/>",
  check: "<path d='m4 12 5 5L20 6'/>",
  archive: "<rect x=3 y=4 width=18 height=4 rx=1/><path d='M5 8v12h14V8'/><path d='M10 12h4'/>",
  clock: "<circle cx=12 cy=12 r=9/><path d='M12 7v5l3 2'/>",
  circle: "<circle cx=12 cy=12 r=8/>",
  file: "<path d='M6 2h8l4 4v16H6z'/><path d='M14 2v5h5'/>",
  target: "<circle cx=12 cy=12 r=9/><circle cx=12 cy=12 r=5/><circle cx=12 cy=12 r=1/>",
  building: "<path d='M4 21V5l8-3v19'/><path d='M12 8h8v13'/><path d='M7 8h2M7 12h2M7 16h2M15 12h2M15 16h2'/>",
  link: "<path d='M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1'/><path d='M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1'/>",
  tag: "<path d='M3 12V3h9l9 9-9 9z'/><circle cx=8 cy=8 r=1.5/>",
  comment: "<path d='M21 12a8 8 0 0 1-8 8H5l-2 2V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8z'/>",
  note: "<path d='M5 3h9l5 5v13H5z'/><path d='M14 3v6h5'/><path d='M8 13h8M8 17h6'/>",
  plus: "<path d='M12 5v14M5 12h14'/>",
  edit: "<path d='M12 20h9'/><path d='M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'/>",
  trash: "<path d='M4 7h16'/><path d='M9 7V4h6v3'/><path d='M6 7l1 14h10l1-14'/>",
  previous: "<path d='m15 18-6-6 6-6'/>",
  next: "<path d='m9 6 6 6-6 6'/>",
  search: "<circle cx=11 cy=11 r=7/><path d='m20 20-4-4'/>",
  restore: "<path d='M3 12a9 9 0 1 0 3-7'/><path d='M3 4v5h5'/>",
  chat: "<path d='M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1-4a8.5 8.5 0 1 1 16-4.5z'/><path d='M8 12h.01M12 12h.01M16 12h.01'/>",
  close: "<path d='M6 6l12 12M18 6 6 18'/>",
  send: "<path d='m22 2-7 20-4-9-9-4z'/><path d='M22 2 11 13'/>",
  spark: "<path d='M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z'/><path d='M19 3v3M21.5 4.5h-3'/>",
  user: "<circle cx=12 cy=8 r=4/><path d='M4 21a8 8 0 0 1 16 0'/>",
  arrow: "<path d='M5 12h14M13 6l6 6-6 6'/>",
  filter: "<path d='M3 5h18l-7 8v6l-4 2v-8z'/>",
  info: "<circle cx=12 cy=12 r=9/><path d='M12 11v5M12 8h.01'/>",
  copy: "<rect x=9 y=9 width=12 height=12 rx=2/><path d='M5 15V5a2 2 0 0 1 2-2h10'/>",
};

export type IconName = keyof typeof paths;

export function Icon({ name, size = 18, ...props }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  const markup = (paths[name] ?? paths.file).replace(/\/>/g, " />");
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
