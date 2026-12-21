import type { ComponentType } from "react";
import {
  IconAdjustmentsHorizontal,
  IconAlertTriangle,
  IconArrowBarLeft,
  IconArrowBarRight,
  IconArrowDown,
  IconArrowLeft,
  IconArrowRight,
  IconArrowsLeftRight,
  IconArrowUp,
  IconBookmark,
  IconBookmarkFilled,
  IconBuildingSkyscraper,
  IconCalendar,
  IconCategory,
  IconChartBar,
  IconChartDonut3,
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconCircleDashed,
  IconCopy,
  IconDatabase,
  IconDots,
  IconDownload,
  IconEye,
  IconEyeOff,
  IconFocus2,
  IconGitBranch,
  IconGripVertical,
  IconHistory,
  IconHome,
  IconInfoCircle,
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconLayoutSidebarRightCollapse,
  IconLayoutSidebarRightExpand,
  IconList,
  IconLoader2,
  IconLogin2,
  IconLogout2,
  IconMail,
  IconMap,
  IconMaximize,
  IconMessagePlus,
  IconMessages,
  IconMinimize,
  IconMinus,
  IconPencil,
  IconPin,
  IconPinFilled,
  IconPlayerStop,
  IconPlus,
  IconRefresh,
  IconRoad,
  IconRotate2,
  IconSearch,
  IconSend2,
  IconShieldCheck,
  IconStack2,
  IconTable,
  IconTrash,
  IconTrendingUp,
  IconUpload,
  IconUser,
  IconWifiOff,
  IconWorld,
  IconX,
  IconZoomIn,
  type IconProps as TablerIconProps,
} from "@tabler/icons-react";
import type { IconComponentProps } from "./gis-icons";

export {
  AdminBoundaryIcon,
  BufferZoneIcon,
  CrosshairIcon,
  CustomLayerIcon,
  DemographicsIcon,
  GoogleMarkIcon,
  H3GridIcon,
  PoiMarkerIcon,
  WebgisAiIcon,
  type IconComponentProps,
} from "./gis-icons";

export const ICON_STROKE = 1.6;

export const ICON_SIZE = {
  xs: 14,
  sm: 16,
  md: 18,
  lg: 20,
} as const;

export type AppIconComponent = ComponentType<IconComponentProps>;

function wrapTabler(TablerIcon: ComponentType<TablerIconProps>): AppIconComponent {
  function WrappedIcon({ size = ICON_SIZE.sm, stroke = ICON_STROKE, ...props }: IconComponentProps) {
    return <TablerIcon size={size} stroke={stroke} aria-hidden="true" {...props} />;
  }
  WrappedIcon.displayName = TablerIcon.displayName ?? TablerIcon.name ?? "AppIcon";
  return WrappedIcon;
}

export const AlertIcon = wrapTabler(IconAlertTriangle);
export const ArrowDownIcon = wrapTabler(IconArrowDown);
export const ArrowLeftIcon = wrapTabler(IconArrowLeft);
export const ArrowRightIcon = wrapTabler(IconArrowRight);
export const ArrowUpIcon = wrapTabler(IconArrowUp);
export const BookmarkFilledIcon = wrapTabler(IconBookmarkFilled);
export const BookmarkIcon = wrapTabler(IconBookmark);
export const EnterpriseIcon = wrapTabler(IconBuildingSkyscraper);
export const CalendarIcon = wrapTabler(IconCalendar);
export const CategoryIcon = wrapTabler(IconCategory);
export const ChartBarIcon = wrapTabler(IconChartBar);
export const ChartDonutIcon = wrapTabler(IconChartDonut3);
export const CheckIcon = wrapTabler(IconCheck);
export const ChevronDownIcon = wrapTabler(IconChevronDown);
export const ChevronRightIcon = wrapTabler(IconChevronRight);
export const CircleDashedIcon = wrapTabler(IconCircleDashed);
export const CloseIcon = wrapTabler(IconX);
export const CopyIcon = wrapTabler(IconCopy);
export const DatabaseIcon = wrapTabler(IconDatabase);
export const DotsIcon = wrapTabler(IconDots);
export const DownloadIcon = wrapTabler(IconDownload);
export const ExpandWidthIcon = wrapTabler(IconArrowBarRight);
export const EyeIcon = wrapTabler(IconEye);
export const EyeOffIcon = wrapTabler(IconEyeOff);
export const FocusIcon = wrapTabler(IconFocus2);
export const GlobeIcon = wrapTabler(IconWorld);
export const GripIcon = wrapTabler(IconGripVertical);
export const HistoryIcon = wrapTabler(IconHistory);
export const HomeIcon = wrapTabler(IconHome);
export const InfoIcon = wrapTabler(IconInfoCircle);
export const LayersIcon = wrapTabler(IconStack2);
export const LineageIcon = wrapTabler(IconGitBranch);
export const ListIcon = wrapTabler(IconList);
export const LoginIcon = wrapTabler(IconLogin2);
export const LogoutIcon = wrapTabler(IconLogout2);
export const MailIcon = wrapTabler(IconMail);
export const MapViewIcon = wrapTabler(IconMap);
export const MaximizeIcon = wrapTabler(IconMaximize);
export const MessagePlusIcon = wrapTabler(IconMessagePlus);
export const MessagesIcon = wrapTabler(IconMessages);
export const MinimizeIcon = wrapTabler(IconMinimize);
export const MinusIcon = wrapTabler(IconMinus);
export const PanelLeftCloseIcon = wrapTabler(IconLayoutSidebarLeftCollapse);
export const PanelLeftOpenIcon = wrapTabler(IconLayoutSidebarLeftExpand);
export const PanelRightCloseIcon = wrapTabler(IconLayoutSidebarRightCollapse);
export const PanelRightOpenIcon = wrapTabler(IconLayoutSidebarRightExpand);
export const PencilIcon = wrapTabler(IconPencil);
export const PinFilledIcon = wrapTabler(IconPinFilled);
export const PinIcon = wrapTabler(IconPin);
export const PlusIcon = wrapTabler(IconPlus);
export const RefreshIcon = wrapTabler(IconRefresh);
export const RoadIcon = wrapTabler(IconRoad);
export const ResetIcon = wrapTabler(IconRotate2);
export const SearchIcon = wrapTabler(IconSearch);
export const SendIcon = wrapTabler(IconSend2);
export const ShieldCheckIcon = wrapTabler(IconShieldCheck);
export const ShrinkWidthIcon = wrapTabler(IconArrowBarLeft);
export const SlidersIcon = wrapTabler(IconAdjustmentsHorizontal);
export const SpinnerIcon = wrapTabler(IconLoader2);
export const StopIcon = wrapTabler(IconPlayerStop);
export const SwapIcon = wrapTabler(IconArrowsLeftRight);
export const TableIcon = wrapTabler(IconTable);
export const TrashIcon = wrapTabler(IconTrash);
export const TrendingUpIcon = wrapTabler(IconTrendingUp);
export const UploadIcon = wrapTabler(IconUpload);
export const UserIcon = wrapTabler(IconUser);
export const WifiOffIcon = wrapTabler(IconWifiOff);
export const ZoomInIcon = wrapTabler(IconZoomIn);
