import { describe, expect, it } from "bun:test";
import type { ParjsFailure } from "parjs/internal";
import { type Expression, expression } from "~/models/utils/filters/parser";

function parse(
	filter: string,
): { ok: true; value: Expression } | { ok: false } {
	const ret = expression.parse(filter);
	if (ret.isOk) return { ok: true, value: ret.value };
	const fail = ret as ParjsFailure;
	console.log(fail.toString());
	return {
		ok: false,
		reason: fail.reason,
		trace: {
			...fail.trace,
			location: fail.trace.location,
			leftover: fail.trace.input.substring(fail.trace.location.column),
		},
	} as any;
}

describe("Parse filter", () => {
	it("Handle eq", () => {
		const ret = parse("status eq finished");
		expect(ret).toMatchObject({
			ok: true,
			value: {
				type: "op",
				operator: "eq",
				property: { name: "status" },
				value: { type: "enum", value: "finished" },
			},
		});
	});
	it("Handle lt", () => {
		const ret = parse("rating lt 10");
		expect(ret).toMatchObject({
			ok: true,
			value: {
				type: "op",
				operator: "lt",
				property: { name: "rating" },
				value: { type: "int", value: 10 },
			},
		});
	});
	it("Handle dates", () => {
		const ret = parse("airDate ge 2022-10-12");
		expect(ret).toMatchObject({
			ok: true,
			value: {
				type: "op",
				operator: "ge",
				property: { name: "airDate" },
				value: { type: "date", value: new Date("2022-10-12") },
			},
		});
	});
	it("Handle not", () => {
		const ret = parse("not rating lt 10");
		expect(ret).toMatchObject({
			ok: true,
			value: {
				type: "not",
				expression: {
					type: "op",
					operator: "lt",
					property: { name: "rating" },
					value: { type: "int", value: 10 },
				},
			},
		});
	});
	it("Handle top level brackets", () => {
		const ret = parse("(rating lt 10)");
		expect(ret).toMatchObject({
			ok: true,
			value: {
				type: "op",
				operator: "lt",
				property: { name: "rating" },
				value: { type: "int", value: 10 },
			},
		});
	});
	it("Handle top level brackets with not", () => {
		const ret = parse("(not rating lt 10)");
		expect(ret).toMatchObject({
			ok: true,
			value: {
				type: "not",
				expression: {
					type: "op",
					operator: "lt",
					property: { name: "rating" },
					value: { type: "int", value: 10 },
				},
			},
		});
	});
	it("Handle and", () => {
		const ret = parse("not rating lt 10 and rating lt 20");
		expect(ret).toMatchObject({
			ok: true,
			value: {
				type: "and",
				lhs: {
					type: "not",
					expression: {
						type: "op",
						operator: "lt",
						property: { name: "rating" },
						value: { type: "int", value: 10 },
					},
				},
				rhs: {
					type: "op",
					operator: "lt",
					property: { name: "rating" },
					value: { type: "int", value: 20 },
				},
			},
		});
	});
	it("Handle or", () => {
		const ret = parse(
			"not rating lt 10 and rating lt 20 or (status eq finished and not status ne airing)",
		);
		expect(ret).toMatchObject({
			ok: true,
			value: {
				type: "or",
				lhs: {
					type: "and",
					lhs: {
						type: "not",
						expression: {
							type: "op",
							operator: "lt",
							property: { name: "rating" },
							value: { type: "int", value: 10 },
						},
					},
					rhs: {
						type: "op",
						operator: "lt",
						property: { name: "rating" },
						value: { type: "int", value: 20 },
					},
				},
				rhs: {
					type: "and",
					lhs: {
						type: "op",
						operator: "eq",
						property: { name: "status" },
						value: { type: "enum", value: "finished" },
					},
					rhs: {
						type: "not",
						expression: {
							type: "op",
							operator: "ne",
							property: { name: "status" },
							value: { type: "enum", value: "airing" },
						},
					},
				},
			},
		});
	});
	it('Handle eq with " string', () => {
		const ret = parse('tags eq "magic armor"');
		expect(ret).toMatchObject({
			ok: true,
			value: {
				type: "op",
				operator: "eq",
				property: { name: "tags" },
				value: { type: "string", value: "magic armor" },
			},
		});
	});
	it("Handle eq with ' string", () => {
		const ret = parse("tags eq 'magic armor'");
		expect(ret).toMatchObject({
			ok: true,
			value: {
				type: "op",
				operator: "eq",
				property: { name: "tags" },
				value: { type: "string", value: "magic armor" },
			},
		});
	});

	it("Handle escaped quotes in strings", () => {
		const ret = parse(String.raw`name eq "a \"b\" 'c' \\" and name eq 'it\'s'`);
		expect(ret).toMatchObject({
			ok: true,
			value: {
				type: "and",
				lhs: { value: { type: "string", value: "a \"b\" 'c' \\" } },
				rhs: { value: { type: "string", value: "it's" } },
			},
		});
	});

	it("Handle eq with string, no quote", () => {
		const ret = parse("tags eq magic");
		expect(ret).toMatchObject({
			ok: true,
			value: {
				type: "op",
				operator: "eq",
				property: { name: "tags" },
				// this is parsed as enum but is handled afterwards
				value: { type: "enum", value: "magic" },
			},
		});
	});
	it("Handle decimals", () => {
		const ret = parse("order gt 13.5 and order lt 15");
		expect(ret).toMatchObject({
			ok: true,
			value: {
				type: "and",
				lhs: {
					property: { name: "order" },
					value: { type: "float", value: 13.5 },
				},
				rhs: { property: { name: "order" }, value: { type: "int", value: 15 } },
			},
		});
	});
	it("Handle operators after brackets", () => {
		const ret = parse("(rating lt 10) or (rating gt 20)");
		expect(ret).toMatchObject({ ok: true, value: { type: "or" } });
	});
	it("Handle slugs with digits", () => {
		const ret = parse(
			"studios has a-1-pictures and studios has 1st-place and (staff has a-2)",
		);
		expect(ret).toMatchObject({
			ok: true,
			value: {
				type: "and",
				lhs: {
					type: "and",
					lhs: { value: { type: "string", value: "a-1-pictures" } },
					rhs: { value: { type: "string", value: "1st-place" } },
				},
				rhs: { value: { type: "string", value: "a-2" } },
			},
		});
	});
	it("Handle unquoted strings before an operator", () => {
		const ret = parse("name eq foo.bar and rating gt 10");
		expect(ret).toMatchObject({
			ok: true,
			value: {
				type: "and",
				lhs: { value: { type: "string", value: "foo.bar" } },
				rhs: { value: { type: "int", value: 10 } },
			},
		});
	});
});
