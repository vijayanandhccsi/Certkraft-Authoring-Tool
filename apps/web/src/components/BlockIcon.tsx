import {
  ChevronsUpDown,
  Code2,
  Columns2,
  GalleryHorizontal,
  GitBranch,
  GitCommitHorizontal,
  Heading2,
  Image as ImageIcon,
  Info,
  Layers,
  List,
  MessageSquareQuote,
  Minus,
  PanelTop,
  Pilcrow,
  Table,
  Video as VideoIcon,
  Volume2,
} from "lucide-react";
import type { BlockType } from "@certkraft/blocks";

interface BlockIconProps {
  type: BlockType;
  size?: number;
  className?: string;
}

export function BlockIcon({ type, size = 16, className }: BlockIconProps) {
  switch (type) {
    case "heading":
      return <Heading2 size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
    case "paragraph":
      return <Pilcrow size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
    case "list":
      return <List size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
    case "quote":
      return (
        <MessageSquareQuote
          size={size}
          strokeWidth={1.75}
          className={className}
          aria-hidden="true"
        />
      );
    case "callout":
      return <Info size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
    case "code":
      return <Code2 size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
    case "divider":
      return <Minus size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
    case "accordion":
      return (
        <ChevronsUpDown size={size} strokeWidth={1.75} className={className} aria-hidden="true" />
      );
    case "image":
      return <ImageIcon size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
    case "video":
      return <VideoIcon size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
    case "audio":
      return <Volume2 size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
    case "tabs":
      return <PanelTop size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
    case "flipcard":
      return <Layers size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
    case "timeline":
      return (
        <GitCommitHorizontal
          size={size}
          strokeWidth={1.75}
          className={className}
          aria-hidden="true"
        />
      );
    case "table":
      return <Table size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
    case "comparison":
      return <Columns2 size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
    case "carousel":
      return (
        <GalleryHorizontal
          size={size}
          strokeWidth={1.75}
          className={className}
          aria-hidden="true"
        />
      );
    case "scenario":
      return <GitBranch size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
  }
}
