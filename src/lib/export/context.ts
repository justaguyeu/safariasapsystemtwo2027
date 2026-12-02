// Runtime data the export engine needs (gallery photos + accommodations) and
// a notifier so the export code can raise toasts without importing React.
/* eslint-disable @typescript-eslint/no-explicit-any */
export let allGalImgs: any[] = [];
export let allAccoms: any[] = [];
export let notify: (msg: string, type?: "info" | "success" | "error") => void =
  () => {};

export function setExportData(d: { gallery?: any[]; accoms?: any[] }) {
  if (d.gallery) allGalImgs = d.gallery;
  if (d.accoms) allAccoms = d.accoms;
}
export function setNotifier(fn: typeof notify) {
  notify = fn;
}
