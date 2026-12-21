import { isLetter } from "char-info";
import {
	anyChar,
	anyStringOf,
	charWhere,
	digit,
	float,
	letter,
	noCharOf,
	type Parjser,
	string,
} from "parjs";
import {
	between,
	exactly,
	later,
	many,
	many1,
	map,
	maybe,
	not,
	or,
	qthen,
	recover,
	stringify,
	then,
	thenq,
} from "parjs/combinators";

export type Property = {
	type: "property";
	name: string;
	param: string | null;
};
export type Value =
	| { type: "int"; value: number }
	| { type: "float"; value: number }
	| { type: "date"; value: Date }
	| { type: "string"; value: string }
	| { type: "enum"; value: string }
	| { type: "bool"; value: boolean };
const operators = ["eq", "ne", "gt", "ge", "lt", "le", "has"] as const;
export type Operator = (typeof operators)[number];
export type Expression =
	| { type: "op"; operator: Operator; property: Property; value: Value }
	| { type: "and"; lhs: Expression; rhs: Expression }
	| { type: "or"; lhs: Expression; rhs: Expression }
	| { type: "not"; expression: Expression };

function t<T>(parser: Parjser<T>): Parjser<T> {
	return parser.pipe(thenq(string(" ").pipe(many())));
}

const property = t(
	letter().pipe(
		many1(),
		stringify(),
		then(
			string(":").pipe(qthen(letter().pipe(many1(), stringify())), maybe(null)),
		),
		map(([prop, param]) => ({
			type: "property" as const,
			name: prop,
			param: param,
		})),
	),
).expects("a property");

// a value must end on a token boundary, else `a-1-pictures` would parse as the
// enum `a-` and fail on `1-pictures` instead of falling back to a string.
// the failure is soft so the `or` below backtracks to the next kind of value.
function v<T>(parser: Parjser<T>): Parjser<T> {
	return parser.pipe(
		thenq(noCharOf(" )").pipe(not())),
		recover(() => ({ kind: "Soft" })),
	);
}

const numberVal = v(
	float().pipe(
		map((f) => ({
			type: Number.isInteger(f) ? ("int" as const) : ("float" as const),
			value: f,
		})),
	),
);
const dateVal = v(
	digit(10).pipe(
		exactly(4),
		stringify(),
		thenq(string("-")),
		then(
			digit(10).pipe(exactly(2), stringify(), thenq(string("-"))),
			digit(10).pipe(exactly(2), stringify()),
		),
		map(([year, month, day]) => ({
			type: "date" as const,
			value: new Date(`${year}-${month}-${day}`),
		})),
	),
).expects("a date");
const enumVal = v(
	charWhere(
		(x) =>
			isLetter(x) ||
			x === "-" || {
				reason: "Expected a letter or a `-`",
			},
	).pipe(
		many1(),
		stringify(),
		map((e) => ({ type: "enum" as const, value: e })),
	),
).expects("an enum value");
// `\` escapes the next char (`"a \"b\""` -> `a "b"`)
const quoted = (q: string) =>
	noCharOf(`${q}\\`).pipe(
		or(string("\\").pipe(qthen(anyChar()))),
		many1(),
		stringify(),
		between(q),
	);
const strVal = quoted('"')
	.pipe(
		or(quoted("'"), noCharOf(" )").pipe(many1(), stringify())),
		map((s) => ({ type: "string" as const, value: s })),
	)
	.expects("a string");
const value = t(
	// until we get the `-` character, this could be an int or a float.
	dateVal.pipe(or(numberVal, enumVal, strVal)),
).expects("a valid value");

const operator = t(anyStringOf(...operators)).expects("an operator");

export const operation = property
	.pipe(
		then(operator, value),
		map(([property, operator, value]) => ({
			type: "op" as const,
			property,
			operator,
			value,
		})),
	)
	.expects("an operation");

// grammar:
//
// operation = property operator value
// property = letter { letter }
// operator = "eq" | "lt" | ...
// value = ...
//
// expression = expr { binn expr }
// expr =
//   | "not" expr
//   | "(" expression ")"
//   | operation
// bin = "and" | "or"
//
const expr = later<Expression>();

export const expression = expr.pipe(
	then(t(anyStringOf("and", "or")).pipe(then(expr), many())),
	map(([first, expr]) =>
		expr.reduce<Expression>(
			(lhs, [op, rhs]) => ({ type: op, lhs, rhs }),
			first,
		),
	),
);

const notExpr = t(string("not")).pipe(
	qthen(expr),
	map((expression) => ({ type: "not" as const, expression })),
);

const brackets = t(expression.pipe(between("(", ")")));

expr.init(notExpr.pipe(or(brackets, operation)));
