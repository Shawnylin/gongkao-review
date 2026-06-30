<script setup>
/**
 * Lucide 图标统一包装组件
 * 用法: <LucideIcon name="Home" :size="22" />
 */
import * as LucideIcons from 'lucide-vue-next';

const props = defineProps({
  name: { type: String, required: true },
  size: { type: [Number, String], default: 22 },
  class: { type: String, default: '' },
});

const icons = {
  Home: LucideIcons.Home,
  BarChart3: LucideIcons.BarChart3,
  BookOpen: LucideIcons.BookOpen,
  Book: LucideIcons.Book,
  Bot: LucideIcons.Bot,
  Settings: LucideIcons.Settings,
  Plus: LucideIcons.Plus,
  ChevronRight: LucideIcons.ChevronRight,
  RefreshCw: LucideIcons.RefreshCw,
  Check: LucideIcons.Check,
  X: LucideIcons.X,
  AlertTriangle: LucideIcons.AlertTriangle,
  Search: LucideIcons.Search,
  Menu: LucideIcons.Menu,
  PenSquare: LucideIcons.PenSquare,
  Trash2: LucideIcons.Trash2,
  ArrowUp: LucideIcons.ArrowUp,
  Square: LucideIcons.Square,
  Sun: LucideIcons.Sun,
  Moon: LucideIcons.Moon,
  Upload: LucideIcons.Upload,
  Download: LucideIcons.Download,
  Save: LucideIcons.Save,
  Eye: LucideIcons.Eye,
  EyeOff: LucideIcons.EyeOff,
  Lock: LucideIcons.Lock,
  HelpCircle: LucideIcons.HelpCircle,
  Target: LucideIcons.Target,
  Award: LucideIcons.Award,
  Sparkles: LucideIcons.Sparkles,
  ClipboardList: LucideIcons.ClipboardList,
  Edit: LucideIcons.Edit,
  FileText: LucideIcons.FileText,
  PartyPopper: LucideIcons.PartyPopper,
  ChevronLeft: LucideIcons.ChevronLeft,
  Star: LucideIcons.Star,
  Smile: LucideIcons.Smile,
  Frown: LucideIcons.Frown,
  SmilePlus: LucideIcons.SmilePlus,
  Brain: LucideIcons.Brain,
  BarChart: LucideIcons.BarChart,
  PieChart: LucideIcons.PieChart,
  TrendingUp: LucideIcons.TrendingUp,
  Calendar: LucideIcons.Calendar,
  Clock: LucideIcons.Clock,
  Timer: LucideIcons.Timer,
  FileDown: LucideIcons.FileDown,
  FileUp: LucideIcons.FileUp,
  MoreHorizontal: LucideIcons.MoreHorizontal,
  List: LucideIcons.List,
  Grid: LucideIcons.Grid,
  Filter: LucideIcons.Filter,
  SortAsc: LucideIcons.SortAsc,
  MessageSquare: LucideIcons.MessageSquare,
  Send: LucideIcons.Send,
  StopCircle: LucideIcons.StopCircle,
  History: LucideIcons.History,
  PlusCircle: LucideIcons.PlusCircle,
  ExternalLink: LucideIcons.ExternalLink,
  Info: LucideIcons.Info,
};
</script>

<template>
  <component
    :is="icons[name] || LucideIcons.HelpCircle"
    :size="Number(size)"
    :class="$attrs.class || ''"
    :stroke-width="1.5"
    style="display: inline-block; vertical-align: middle;"
  />
</template>
