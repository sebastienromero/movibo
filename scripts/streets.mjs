// Prépare le fond local hors du navigateur. Format de tuiles repris de Buses Bogotá.
import { mkdirSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

const SOURCE = "https://tiles.openfreemap.org/planet";
export const AREA = { south: 4.34, north: 4.94, west: -74.4, east: -73.92 };
const [FIRST, LAST] = [9, 14];
const STREETS = ["motorway", "trunk", "primary", "secondary", "tertiary", "minor"];
const PLACES = { town: [11, 10, 12], suburb: [13, 10, 13], quarter: [14, 13, 14], neighbourhood: [14, 14, 14] };
const SIZE = 4096;

const text = new TextDecoder();
const utf8 = new TextEncoder();

// Lit un entier encodé sur un ou plusieurs octets.
function varint(b, at) {
	let value = 0;
	let scale = 1;
	while (at.i < b.length) {
		const byte = b[at.i++];
		value += (byte & 127) * scale;
		if (byte < 128) return value;
		scale *= 128;
	}
	throw Error("Tuile incomplète");
}
// Parcourt les champs du format binaire des tuiles.
function* fields(b) {
	const at = { i: 0 };
	while (at.i < b.length) {
		const key = varint(b, at);
		const type = key & 7;
		if (type === 0) yield { field: key >> 3, value: varint(b, at) };
		else {
			const length = type === 2 ? varint(b, at) : type === 5 ? 4 : 8;
			yield { field: key >> 3, value: b.subarray(at.i, (at.i += length)) };
		}
	}
}
const number = (n) => {
	const out = [];
	for (; n > 127; n = Math.floor(n / 128)) out.push((n & 127) | 128);
	return [...out, n];
};
const block = (field, bytes) => [...number(field * 8 + 2), ...number(bytes.length), ...bytes];

// Extrait les couches et leurs propriétés depuis OpenFreeMap.
export function read(tile) {
	const layers = {};
	for (const { field, value } of fields(tile)) {
		if (field !== 3) continue;
		let name = "";
		const [keys, values, features] = [[], [], []];
		for (const f of fields(value)) {
			if (f.field === 1) name = text.decode(f.value);
			else if (f.field === 2) features.push(f.value);
			else if (f.field === 3) keys.push(text.decode(f.value));
			else if (f.field === 4) {
				const first = fields(f.value).next().value;
				values.push(first.field === 1 ? text.decode(first.value) : undefined);
			}
		}
		layers[name] = features.map((bytes) => {
			const out = { tags: {}, type: 0, lines: [] };
			for (const f of fields(bytes)) {
				if (f.field === 2) for (const at = { i: 0 }; at.i < f.value.length; ) out.tags[keys[varint(f.value, at)]] = values[varint(f.value, at)];
				if (f.field === 3) out.type = f.value;
				if (f.field === 4) out.lines = lines(f.value);
			}
			return out;
		});
	}
	return layers;
}
// Reconstitue les coordonnées à partir des déplacements successifs.
function lines(b) {
	const out = [];
	const at = { i: 0 };
	const signed = () => {
		const n = varint(b, at);
		return n % 2 ? -(n + 1) / 2 : n / 2;
	};
	let [x, y] = [0, 0];
	while (at.i < b.length) {
		const command = varint(b, at);
		if ((command & 7) === 7) continue;
		for (let n = command >> 3; n--; ) {
			x += signed();
			y += signed();
			if ((command & 7) === 1) out.push([]);
			out.at(-1).push(x, y);
		}
	}
	return out;
}
// Écrit seulement la géométrie et le nom ou la classe utiles au dessin.
export function write(layers) {
	const zigzag = (n) => (n < 0 ? -n * 2 - 1 : n * 2);
	return new Uint8Array(
		Object.entries(layers).filter(([, features]) => features.length).flatMap(([name, features]) => {
			const words = [...new Set(features.map((f) => f.word))];
			const body = features.flatMap((f) => {
				let [x, y] = [0, 0];
				const geometry = f.lines.flatMap((l) => {
					const out = [];
					for (let i = 0; i < l.length; i += 2) {
						if (i === 0) out.push(...number(9));
						if (i === 2) out.push(...number(((l.length / 2 - 1) << 3) | 2));
						out.push(...number(zigzag(l[i] - x)), ...number(zigzag(l[i + 1] - y)));
						[x, y] = [l[i], l[i + 1]];
					}
					return out;
				});
				return block(2, [...(f.word ? block(2, [0, ...number(words.indexOf(f.word))]) : []), ...block(4, geometry)]);
			});
			return block(3, [...block(1, utf8.encode(name)), ...body, ...words.filter(Boolean).flatMap((w) => block(4, block(1, utf8.encode(w))))]);
		}),
	);
}

// Douglas-Peucker conserve les virages visibles à ce zoom.
export function simplify(line, least) {
	const n = line.length / 2;
	if (n < 3) return line;
	const keep = new Set([0, n - 1]);
	const stack = [[0, n - 1]];
	while (stack.length) {
		const [a, b] = stack.pop();
		const [ax, ay, dx, dy] = [line[a * 2], line[a * 2 + 1], line[b * 2] - line[a * 2], line[b * 2 + 1] - line[a * 2 + 1]];
		const size = dx * dx + dy * dy;
		let [far, at] = [least, 0];
		for (let i = a + 1; i < b; i++) {
			const [px, py] = [line[i * 2] - ax, line[i * 2 + 1] - ay];
			const t = size ? Math.max(0, Math.min(1, (px * dx + py * dy) / size)) : 0;
			const d = Math.hypot(px - t * dx, py - t * dy);
			if (d > far) [far, at] = [d, i];
		}
		if (at) {
			keep.add(at);
			stack.push([a, at], [at, b]);
		}
	}
	return line.filter((_, i) => keep.has(i >> 1));
}

// Récupère les noms des quartiers dans les niveaux plus détaillés.
function gather(all, z, x, y, from, layer, wanted) {
	const times = 2 ** (from - z);
	const out = [];
	for (let i = 0; i < times; i++)
		for (let j = 0; j < times; j++)
			for (const f of all.get(`${from}/${x * times + i}/${y * times + j}`)?.[layer] ?? [])
				if (wanted(f)) out.push({ ...f, lines: f.lines.map((l) => l.map((v, k) => Math.round((v + (k % 2 ? j : i) * SIZE) / times))) });
	return out;
}
// Garde les rues, les noms de lieux, les parcs et les plans d’eau.
export function slim(all, z, x, y) {
	const tile = all.get(`${z}/${x}/${y}`);
	const least = 4; // half a pixel, a tile being drawn on 512 to 1024 pixels
	const thin = (f, word) => ({ word, lines: f.lines.map((l) => simplify(l, least)).filter((l) => l.length > 2) });
	const some = (f) => f.lines.length;
	const streets = (tile.transportation ?? []).filter((f) => STREETS.includes(f.tags.class)).map((f) => thin(f, f.tags.class));
	const kinds = Object.groupBy(streets, (f) => f.word);
	const places = Object.entries(PLACES).flatMap(([kind, [from, first, last]]) => {
		if (z < first || z > last) return [];
		const source = Math.max(from, z);
		const inside = ([[px, py]]) => px >= 0 && py >= 0 && px < SIZE && py < SIZE;
		return gather(all, z, x, y, source, "place", (f) => f.tags.class === kind && f.tags.name && inside(f.lines))
			.map((f) => ({ word: f.tags.name.replace(/^Localidad /, ""), lines: [f.lines[0].slice(0, 2)] }));
	});
	const once = new Map(places.map((p) => [p.word, p])); // Chapinero is a suburb, a quarter and a neighbourhood
	return write({
		water: (tile.water ?? []).map((f) => thin(f)).filter(some),
		landcover: (tile.landcover ?? []).filter((f) => ["grass", "wood"].includes(f.tags.class)).map((f) => thin(f)).filter(some),
		transportation: Object.entries(kinds).map(([word, list]) => ({ word, lines: list.flatMap((f) => f.lines) })).filter(some),
		transportation_name: (tile.transportation_name ?? []).filter((f) => STREETS.includes(f.tags.class) && f.tags.name).map((f) => thin(f, f.tags.name)).filter(some),
		place: [...once.values()],
	});
}

// Énumère les cases de la grille qui touchent la zone de Bogotá.
export function tilesOf({ south, north, west, east }, z) {
	const n = 2 ** z;
	const column = (lon) => Math.floor(((lon + 180) / 360) * n);
	const row = (lat) => Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n);
	const out = [];
	for (let x = column(west); x <= column(east); x++) for (let y = row(north); y <= row(south); y++) out.push([z, x, y]);
	return out;
}

// Réessayer les coupures passagères lors d’une compilation sans cache.
async function download(url) {
	for (let attempt = 0; ; attempt++) {
		try {
			const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
			if (!response.ok) throw Error(url + " : HTTP " + response.status);
			return new Uint8Array(await response.arrayBuffer());
		} catch (error) {
			if (attempt >= 2) throw error;
			await new Promise(resolve => setTimeout(resolve, 1000 * (attempt+1)));
		}
	}
}

// Télécharge le fond une seule fois, en limitant les requêtes simultanées.
export async function downloadStreets() {
	const { tiles } = JSON.parse(text.decode(await download(SOURCE)));
	const wanted = [];
	for (let z = FIRST; z <= LAST; z++) wanted.push(...tilesOf(AREA, z));
	console.log(`${wanted.length} tiles from ${tiles[0]}`);
	const all = new Map();
	const queue = [...wanted];
	await Promise.all(Array.from({ length: 6 }, async () => {
		for (let t; (t = queue.pop()); ) {
			const [z, x, y] = t;
			const bytes = await download(tiles[0].replace("{z}", z).replace("{x}", x).replace("{y}", y));
			all.set(t.join("/"), read(bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes));
		}
	}));
	const folder = new URL("../data-source/streets/", import.meta.url);
	for (const [z, x, y] of wanted) {
		mkdirSync(new URL(`${z}/${x}/`, folder), { recursive: true });
		writeFileSync(new URL(`${z}/${x}/${y}.json`, folder), slim(all, z, x, y));
	}
}
