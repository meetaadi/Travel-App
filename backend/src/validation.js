import { z } from 'zod';

const shortText = (max, label) => z.string().trim().min(1, `${label} is required.`).max(max, `${label} is too long.`);
export const registerSchema = z.object({
  displayName: shortText(80, 'Name'),
  username: z.string().trim().min(3, 'Username must be at least 3 characters.').max(24, 'Username must be at most 24 characters.').regex(/^[a-zA-Z0-9_]+$/, 'Use only letters, numbers, and underscores in your username.'),
  email: z.string().trim().email('Enter a valid email address.').max(254).transform(value => value.toLowerCase()),
  password: z.string().min(10, 'Password must be at least 10 characters.').max(72, 'Password is too long.'),
});
export const loginSchema = z.object({ email: z.string().trim().email('Enter a valid email address.').transform(value => value.toLowerCase()), password: z.string().min(1, 'Enter your password.').max(72) });
export const postSchema = z.object({ title: shortText(140, 'Title'), text: shortText(2000, 'Story'), place: shortText(120, 'Place'), imageRef: z.string().trim().max(160).default(''), tag: z.string().trim().max(40).default('Travel note'), visibility: z.enum(['private','followers','public']).default('public') });
export const planSchema = z.object({ title: shortText(140, 'Trip name'), place: shortText(120, 'Place'), tripType: z.enum(['Drive', 'Long weekend', 'Vacay']), date: z.string().trim().max(60).default(''), startDate: z.string().date().nullable().optional(), endDate: z.string().date().nullable().optional(), duration: z.string().trim().max(40).default(''), distance: z.string().trim().max(40).default(''), stops: z.string().trim().max(40).default(''), routeSummary: z.string().trim().max(500).default(''), notes: z.string().trim().max(5000).default(''), visibility: z.enum(['private','followers','public']).default('private'), places: z.array(z.object({ name: shortText(120, 'Stop'), visitDate: z.string().date().nullable().optional(), notes: z.string().trim().max(1000).default('') })).max(100).default([]), imageRef: z.string().trim().max(160).default('') });
export const profileSchema = z.object({ displayName: shortText(80, 'Name'), bio: z.string().trim().max(500).default(''), location: z.string().trim().max(120).default(''), profileVisibility: z.enum(['private','followers','public']).default('public') });
export const commentSchema = z.object({ text: shortText(500, 'Comment') });
export const placeSaveSchema = z.object({ place: shortText(120, 'Place'), country: z.string().trim().max(80).default(''), imageRef: z.string().trim().max(160).default('') });
