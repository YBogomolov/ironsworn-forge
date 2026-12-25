/**
 * Building blocks for deck files. A deck file can come from an older version or from another person, so these
 * schemas never reject a field: each one turns an unknown value into a valid value of its type.
 */
import { Option, Predicate, Schema, SchemaGetter } from "effect"

type UnknownRecord = Readonly<Record<PropertyKey, unknown>>

/** A schema that accepts any input, or no input. `coerce` must be total. */
export const lenient = <S extends Schema.Top>(
  target: S,
  coerce: (input: unknown) => S["Encoded"],
  encode: (value: S["Encoded"]) => unknown = (value) => value,
) =>
  Schema.optional(Schema.Unknown).pipe(
    Schema.decodeTo(target, {
      decode: SchemaGetter.transformOptional((input: Option.Option<unknown>) =>
        Option.some(coerce(Option.getOrUndefined(input))),
      ),
      encode: SchemaGetter.transform(encode),
    }),
  )

export interface NumberRange {
  readonly fallback: number
  readonly min: number
  readonly max: number
}

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

export const toText = (input: unknown, fallback = ""): string => {
  if (input === undefined) return fallback
  return Predicate.isString(input) || Predicate.isNumber(input) || Predicate.isBoolean(input)
    ? String(input)
    : ""
}

export const toNumber = (input: unknown, { fallback, min, max }: NumberRange): number => {
  const value = Predicate.isNumber(input) || Predicate.isString(input) ? Number(input) : fallback
  return Number.isFinite(value) ? clamp(value, min, max) : fallback
}

export const toInteger = (input: unknown, range: NumberRange): number => Math.round(toNumber(input, range))

export const toRecord = (input: unknown): UnknownRecord => (Predicate.isObject(input) ? input : {})

export const toList = <A>(
  input: unknown,
  item: (value: unknown, index: number) => A,
  max = Number.POSITIVE_INFINITY,
): ReadonlyArray<A> =>
  Array.isArray(input) ? input.slice(0, max).map((value: unknown, index) => item(value, index)) : []

export const text = (fallback = "") => lenient(Schema.String, (input) => toText(input, fallback))

export const number = (range: NumberRange) => lenient(Schema.Finite, (input) => toNumber(input, range))

export const integer = (range: NumberRange) => lenient(Schema.Int, (input) => toInteger(input, range))

export const flag = (fallback: boolean) =>
  lenient(Schema.Boolean, (input) => (input === undefined ? fallback : Boolean(input)))

export const texts = (max: number) =>
  lenient(Schema.Array(Schema.String), (input) => toList(input, (item) => toText(item), max))

/** A list of objects. An item that is not an object becomes an empty object, and its fields get their defaults. */
export const records = <S extends Schema.Top>(item: S & { readonly Encoded: UnknownRecord }) =>
  lenient(Schema.Array(item), (input) => toList(input, toRecord))
