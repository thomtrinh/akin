// US street addresses: checking them, splitting them into parts, and comparing them.

import { HttpError } from './http.js';

const STATES = {
  Alabama: 'AL', Alaska: 'AK', Arizona: 'AZ', Arkansas: 'AR', California: 'CA', Colorado: 'CO', Connecticut: 'CT',
  Delaware: 'DE', 'District of Columbia': 'DC', Florida: 'FL', Georgia: 'GA', Hawaii: 'HI', Idaho: 'ID', Illinois: 'IL',
  Indiana: 'IN', Iowa: 'IA', Kansas: 'KS', Kentucky: 'KY', Louisiana: 'LA', Maine: 'ME', Maryland: 'MD',
  Massachusetts: 'MA', Michigan: 'MI', Minnesota: 'MN', Mississippi: 'MS', Missouri: 'MO', Montana: 'MT',
  Nebraska: 'NE', Nevada: 'NV', 'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM', 'New York': 'NY',
  'North Carolina': 'NC', 'North Dakota': 'ND', Ohio: 'OH', Oklahoma: 'OK', Oregon: 'OR', Pennsylvania: 'PA',
  'Rhode Island': 'RI', 'South Carolina': 'SC', 'South Dakota': 'SD', Tennessee: 'TN', Texas: 'TX', Utah: 'UT',
  Vermont: 'VT', Virginia: 'VA', Washington: 'WA', 'West Virginia': 'WV', Wisconsin: 'WI', Wyoming: 'WY',
  'Puerto Rico': 'PR',
};
export const stateCode = (s) => (s && s.length === 2 ? s.toUpperCase() : STATES[s] ?? null);

/** An address id from the client, tidied: "Street, City, ST Zip". */
export function cleanAddress(id) {
  const a = String(id ?? '').trim().replace(/\s+/g, ' ');
  if (a.length < 8 || a.length > 200 || !a.includes(',')) throw new HttpError(400, 'Expected a full address: "Street, City, ST Zip".');
  return a;
}

/** The app's address id: "Street, City, ST Zip". */
export const addressId = ({ line, city, state, zip }) => `${line}, ${city}, ${state}${zip ? ' ' + zip : ''}`;

/** Splits "4512 J St #2, Naples, FL 34102" into { number, street, unit, city, state, zip }. */
export function parseAddress(id) {
  const parts = String(id).split(',').map((s) => s.trim()).filter(Boolean);
  const first = parts[0] ?? '';
  const last = parts[parts.length - 1] ?? '';
  const zip = (last.match(/\b(\d{5})(?:-\d{4})?$/) ?? [])[1] ?? null;
  const state = (last.match(/\b([A-Z]{2})\b/) ?? [])[1] ?? null;
  const city = parts.length >= 3 ? parts[parts.length - 2] : null;
  const m = first.match(/^(\d+[A-Za-z]?)\s+(.*?)(?:\s+(?:#|apt\.?|unit|ste\.?|suite)\s*([\w-]+))?$/i);
  return {
    number: m ? m[1] : null,
    street: m ? m[2] : first,
    unit: m && m[3] ? m[3] : null,
    city,
    state,
    zip,
  };
}

const WORDS = {
  street: 'st', avenue: 'ave', drive: 'dr', court: 'ct', boulevard: 'blvd', lane: 'ln', road: 'rd', place: 'pl',
  terrace: 'ter', circle: 'cir', parkway: 'pkwy', highway: 'hwy', trail: 'trl', square: 'sq', point: 'pt',
  north: 'n', south: 's', east: 'e', west: 'w', northeast: 'ne', northwest: 'nw', southeast: 'se', southwest: 'sw',
};
/** A street name reduced for comparison: "North Bay Shore Drive" and "N Bay Shore Dr" give the same key. */
export const streetKey = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[.,#]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => WORDS[w] ?? w)
    .join(' ');
