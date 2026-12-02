"use client";
/**
 * Single place that maps the app's icon vocabulary to Phosphor Icons
 * (https://phosphoricons.com). Swap weights here to restyle every icon at once.
 */
import {
  MagnifyingGlass, Plus as PhPlus, Key, SignOut, CircleNotch, X as PhX, ImageSquare, CheckCircle,
  WarningCircle, Eye as PhEye, EyeSlash, ArrowRight as PhArrowRight, UserPlus as PhUserPlus,
  MapPin as PhMapPin, Bed, Star as PhStar, Trash, FileText as PhFileText, FileDoc, Calculator as PhCalculator,
  Printer as PhPrinter, ArrowCounterClockwise, PencilSimple, Copy as PhCopy, DotsThree, Path, Compass,
  Camera, Receipt, Users as PhUsers, CaretDown, CaretUp, TrendUp, TrendDown, Sparkle, ListChecks,
  CurrencyDollar, Globe, FilePdf, Funnel, ArrowUpRight, ShieldCheck, Lock, Envelope, SquaresFour, Eye as View,
  CalendarBlank, ChartBar, Image as PhImage, ListBullets, Tag, Suitcase, Power, ArrowLeft as PhArrowLeft,
  Check as PhCheck, Minus as PhMinus, Info as PhInfo, Binoculars, Bank, Wallet,
  type IconProps,
} from "@phosphor-icons/react";
import type { ComponentType } from "react";

type I = ComponentType<IconProps>;
const w = (C: I, weight: IconProps["weight"] = "regular"): I => {
  const Wrapped: I = (p) => <C weight={weight} {...p} />;
  return Wrapped;
};

export const Search = w(MagnifyingGlass, "bold");
export const Plus = w(PhPlus, "bold");
export const KeyRound = w(Key);
export const LogOut = w(SignOut);
export const Loader2 = w(CircleNotch, "bold");
export const X = w(PhX, "bold");
export const ImagePlus = w(ImageSquare, "duotone");
export const CheckCircle2 = w(CheckCircle, "fill");
export const AlertCircle = w(WarningCircle, "fill");
export const Eye = w(PhEye);
export const EyeOff = w(EyeSlash);
export const ArrowRight = w(PhArrowRight, "bold");
export const ArrowLeft = w(PhArrowLeft, "bold");
export const UserPlus = w(PhUserPlus);
export const MapPin = w(PhMapPin, "duotone");
export const Hotel = w(Bed, "duotone");
export const Star = w(PhStar, "fill");
export const Trash2 = w(Trash);
export const FileText = w(PhFileText, "duotone");
export const FileType2 = w(FileDoc, "duotone");
export const Pdf = w(FilePdf);
export const Calculator = w(PhCalculator, "duotone");
export const Printer = w(PhPrinter);
export const RotateCcw = w(ArrowCounterClockwise);
export const Pencil = w(PencilSimple);
export const Copy = w(PhCopy);
export const More = w(DotsThree, "bold");
export const Route = w(Path, "duotone");
export const Safari = w(Compass, "duotone");
export const Gallery = w(Camera, "duotone");
export const InvoiceIcon = w(Receipt, "duotone");
export const Users = w(PhUsers, "duotone");
export const ChevronDown = w(CaretDown, "bold");
export const ChevronUp = w(CaretUp, "bold");
export const TrendUpI = w(TrendUp, "bold");
export const TrendDownI = w(TrendDown, "bold");
export const Spark = w(Sparkle, "fill");
export const Checklist = w(ListChecks, "duotone");
export const Dollar = w(CurrencyDollar, "duotone");
export const GlobeI = w(Globe, "duotone");
export const Filter = w(Funnel);
export const Open = w(ArrowUpRight, "bold");
export const Shield = w(ShieldCheck, "duotone");
export const LockI = w(Lock);
export const Mail = w(Envelope);
export const Grid = w(SquaresFour);
export const ViewI = w(View);
export const Calendar = w(CalendarBlank);
export const Chart = w(ChartBar, "duotone");
export const ImageI = w(PhImage, "duotone");
export const List = w(ListBullets);
export const TagI = w(Tag, "duotone");
export const Luggage = w(Suitcase, "duotone");
export const PowerI = w(Power);
export const Check = w(PhCheck, "bold");
export const Minus = w(PhMinus, "bold");
export const InfoI = w(PhInfo, "fill");
export const Binoc = w(Binoculars, "duotone");
export const BankI = w(Bank, "duotone");
export const WalletI = w(Wallet, "duotone");
