import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export const cn = (...classes: ReadonlyArray<ClassValue>): string => twMerge(clsx(classes))
