import type { ReactNode, SVGProps } from 'react';

function Svg({ children, ...props }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}>
      {children}
    </svg>
  );
}

export const CheckIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>;
export const PlusIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M12 5v14M5 12h14" /></Svg>;
export const MoreIcon = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}><circle cx="5" cy="12" r="1.4" fill="currentColor" /><circle cx="12" cy="12" r="1.4" fill="currentColor" /><circle cx="19" cy="12" r="1.4" fill="currentColor" /></Svg>
);
export const CloseIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M6 6l12 12M18 6L6 18" /></Svg>;
export const BackIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M15 5l-7 7 7 7" /></Svg>;
export const ExternalIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5" /></Svg>;
export const DownloadIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></Svg>;
export const UploadIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M12 20V9M7 14l5-5 5 5M5 4h14" /></Svg>;
export const SparkIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" /></Svg>;
export const ClockIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></Svg>;
export const CalendarIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><rect x="4" y="5.5" width="16" height="14.5" rx="2" /><path d="M4 10h16M9 3.5v4M15 3.5v4" /></Svg>;
export const TrashIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a1 1 0 001 1h8a1 1 0 001-1l1-12M9 7V4.5a.5.5 0 01.5-.5h5a.5.5 0 01.5.5V7" /></Svg>;
export const EditIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" /></Svg>;
export const InstallIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><rect x="6" y="2.5" width="12" height="19" rx="2.5" /><path d="M12 7v7M9 11l3 3 3-3" /></Svg>;
export const HomeIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-5h4v5" /></Svg>;
export const CoinIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><circle cx="12" cy="12" r="8.5" /><path d="M14.8 9.2c-.5-.9-1.6-1.4-2.8-1.4-1.6 0-2.8.8-2.8 2s1.2 1.7 2.8 2.1 2.8.9 2.8 2.1-1.2 2.1-2.8 2.1c-1.3 0-2.4-.6-2.9-1.5M12 6.5v11" /></Svg>;
export const SearchIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></Svg>;
export const ChartIcon = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M5 20V10M12 20V4M19 20v-7" /></Svg>;
