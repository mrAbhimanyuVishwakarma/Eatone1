import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
const databaseName = process.env.MONGODB_DATABASE || "eatone";
let client, database, initPromise;

const clean = (sql) =>
  sql.replace(/\s+FOR UPDATE\s*$/i, "").replace(/\s+/g, " ").trim();
const collection = (name) => database.collection(name);
const options = (session) => (session ? { session } : {});
const duplicate = (error) => {
  if (error?.code === 11000) error.code = "23505";
  throw error;
};

const mongoComparisons = { "<>": "$ne", ">=": "$gte", ">": "$gt", "<=": "$lte", "<": "$lt" };

export function mongoWhere(sql, params) {
  const clause = sql.match(/\bWHERE\s+(.+?)(?:\s+ORDER BY|$)/i)?.[1];
  const filter = {};
  let index = 0;
  for (const part of clause?.split(/\s+AND\s+/i) || []) {
    const comparison = part.match(/^(?:\w+\.)?(\w+)\s*(<>|>=|<=|=|>|<)\s*\?$/);
    const literal = part.match(/^(?:\w+\.)?(\w+)\s*=\s*'([^']*)'$/);
    const field = comparison?.[1] || literal?.[1];
    if (!field) throw new Error("Unsupported Mongo filter condition.");
    if (Object.hasOwn(filter, field)) {
      if (!filter.$and) {
        filter.$and = [{ [field]: filter[field] }];
        delete filter[field];
      }
      if (comparison) {
        const value = params[index++];
        if (value === undefined) throw new Error("Missing Mongo filter parameter.");
        const operator = comparison[2];
        filter.$and.push({ [field]: operator === "=" ? value : { [mongoComparisons[operator]]: value } });
      } else {
        filter.$and.push({ [field]: literal[2] });
      }
      continue;
    }
    if (comparison) {
      const value = params[index++];
      if (value === undefined) throw new Error("Missing Mongo filter parameter.");
      const operator = comparison[2];
      filter[field] = operator === "=" ? value : { [mongoComparisons[operator]]: value };
    } else {
      filter[field] = literal[2];
    }
  }
  if (index !== params.length || (!clause && /\bWHERE\b/i.test(sql)))
    throw new Error("Invalid Mongo filter parameters.");
  return filter;
}

function projectionFromSelect(sql) {
  const selected = sql.match(/^SELECT (.+?) FROM /i)?.[1];
  if (!selected || selected === "*" || selected.includes(".*") || selected.startsWith("COUNT("))
    return undefined;
  return Object.fromEntries(selected.split(",").map((field) => [field.trim().split(".").pop(), 1]));
}

async function select(sql, params, session) {
  if (/FROM sessions s JOIN users u/i.test(sql)) {
    const sessionRow = await collection("sessions").findOne(
      { token: params[0], expires_at: { $gt: params[1] } },
      options(session),
    );
    if (!sessionRow) return [];
    const user = await collection("users").findOne(
      { id: sessionRow.user_id },
      { ...options(session), projection: { _id: 0, id: 1, name: 1, email: 1, role: 1 } },
    );
    return user ? [user] : [];
  }
  if (/FROM orders o JOIN users u/i.test(sql)) {
    const filter = mongoWhere(sql, params);
    const orders = await collection("orders").find(filter, options(session)).sort({ created_at: -1 }).toArray();
    const ids = [...new Set(orders.map((order) => order.user_id))];
    const users = await collection("users").find({ id: { $in: ids } }, options(session)).toArray();
    const emails = new Map(users.map((user) => [user.id, user.email]));
    return orders.map(({ _id, ...order }) => ({ ...order, email: emails.get(order.user_id) || "" }));
  }
  const match = sql.match(/^SELECT .+? FROM (\w+)/i);
  if (!match) throw new Error(`Unsupported Mongo query: ${sql}`);
  const name = match[1];
  const filter = mongoWhere(sql, params);
  if (/SELECT COUNT\(\*\) AS count/i.test(sql))
    return [{ count: await collection(name).countDocuments(filter, options(session)) }];
  const projection = projectionFromSelect(sql);
  const findOptions = { ...options(session), ...(projection ? { projection: { _id: 0, ...projection } } : {}) };
  let cursor = collection(name).find(filter, findOptions);
  if (/ORDER BY featured DESC,\s*created_at DESC/i.test(sql)) cursor = cursor.sort({ featured: -1, created_at: -1 });
  else if (/ORDER BY created_at DESC/i.test(sql)) cursor = cursor.sort({ created_at: -1 });
  const rows = await cursor.toArray();
  return rows.map(({ _id, ...row }) => row);
}

async function insert(sql, params, session) {
  const match = sql.match(/^INSERT INTO (\w+)\s*\(([^)]+)\) VALUES/i);
  if (!match) throw new Error(`Unsupported Mongo insert: ${sql}`);
  const [, name, columnText] = match;
  const columns = columnText.split(",").map((column) => column.trim());
  const document = Object.fromEntries(columns.map((column, index) => [column, params[index]]));
  const conflictField = sql.match(/ON CONFLICT\((\w+)\)/i)?.[1];
  const ignoreConflict = /ON CONFLICT(?:\([^)]*\))? DO NOTHING/i.test(sql);
  const updateConflict = /ON CONFLICT\([^)]*\) DO UPDATE/i.test(sql);
  try {
    if (updateConflict) {
      const updateSetMatch = sql.match(/DO UPDATE SET\s+(.+)$/i)?.[1];
      const setOnUpdate = {};
      if (updateSetMatch) {
        for (const piece of updateSetMatch.split(",").map((s) => s.trim())) {
          let m;
          if ((m = piece.match(/^(\w+)\s*=\s*excluded\.(\w+)$/i))) {
            setOnUpdate[m[1]] = document[m[2]];
          } else if ((m = piece.match(/^(\w+)\s*=\s*'([^']*)'$/))) {
            setOnUpdate[m[1]] = m[2];
          } else if ((m = piece.match(/^(\w+)\s*=\s*(\d+)$/))) {
            setOnUpdate[m[1]] = Number(m[2]);
          }
        }
      }
      const onInsert = Object.fromEntries(
        Object.entries(document).filter(([k]) => !Object.hasOwn(setOnUpdate, k)),
      );
      const updateDoc = Object.keys(setOnUpdate).length
        ? { $set: setOnUpdate, ...(Object.keys(onInsert).length ? { $setOnInsert: onInsert } : {}) }
        : { $set: document };
      await collection(name).updateOne(
        { [conflictField]: document[conflictField] },
        updateDoc,
        { ...options(session), upsert: true },
      );
    } else if (ignoreConflict) {
      const key = conflictField
        ? { [conflictField]: document[conflictField] }
        : name === "wishlist"
          ? { user_id: document.user_id, product_id: document.product_id }
          : name === "subscribers"
            ? { email: document.email }
            : { id: document.id };
      const result = await collection(name).updateOne(key, { $setOnInsert: document }, { ...options(session), upsert: true });
      if (result.upsertedCount === 0) return [];
    } else await collection(name).insertOne(document, options(session));
    return /RETURNING id/i.test(sql) ? [{ id: document.id }] : [];
  } catch (error) {
    duplicate(error);
  }
}

async function update(sql, params, session) {
  const match = sql.match(/^UPDATE (\w+) SET (.+?) WHERE /i);
  if (!match) throw new Error(`Unsupported Mongo update: ${sql}`);
  const [, name, assignments] = match;
  const pieces = assignments.split(",").map((piece) => piece.trim());
  const set = {};
  const inc = {};
  const unset = {};
  let parameterIndex = 0;
  for (const piece of pieces) {
    let part;
    if ((part = piece.match(/^(\w+)=\?$/))) set[part[1]] = params[parameterIndex++];
    else if ((part = piece.match(/^(\w+)=\1-\?$/))) inc[part[1]] = -Number(params[parameterIndex++]);
    else if ((part = piece.match(/^(\w+)=\1\+\?$/))) inc[part[1]] = Number(params[parameterIndex++]);
    // An explicit null still occupies a sparse unique index in MongoDB.
    else if ((part = piece.match(/^(\w+)=NULL$/i))) unset[part[1]] = "";
    else if ((part = piece.match(/^(\w+)='([^']*)'$/))) set[part[1]] = part[2];
    else throw new Error(`Unsupported Mongo assignment: ${piece}`);
  }
  const filterParams = params.slice(parameterIndex);
  const filter = mongoWhere(sql, filterParams);
  const change = {};
  if (Object.keys(set).length) change.$set = set;
  if (Object.keys(inc).length) change.$inc = inc;
  if (Object.keys(unset).length) change.$unset = unset;
  try {
    await collection(name).updateMany(filter, change, options(session));
    return [];
  } catch (error) {
    duplicate(error);
  }
}

async function remove(sql, params, session) {
  const name = sql.match(/^DELETE FROM (\w+)/i)?.[1];
  if (!name) throw new Error(`Unsupported Mongo delete: ${sql}`);
  await collection(name).deleteMany(mongoWhere(sql, params), options(session));
  return [];
}

function adapter(session) {
  return async (statement, params = []) => {
    const sql = clean(statement);
    if (/^SELECT /i.test(sql)) return select(sql, params, session);
    if (/^INSERT /i.test(sql)) return insert(sql, params, session);
    if (/^UPDATE /i.test(sql)) return update(sql, params, session);
    if (/^DELETE /i.test(sql)) return remove(sql, params, session);
    throw new Error(`Unsupported Mongo statement: ${sql}`);
  };
}

export async function initMongo() {
  if (database) return;
  if (!initPromise) {
    initPromise = (async () => {
      if (!uri) throw new Error("MONGODB_URI is not configured.");
      client = new MongoClient(uri, { maxPoolSize: process.env.VERCEL ? 5 : 10 });
      await client.connect();
      database = client.db(databaseName);
      await Promise.all([
        collection("users").createIndex({ id: 1 }, { unique: true }),
        collection("users").createIndex({ email: 1 }, { unique: true }),
        collection("sessions").createIndex({ token: 1 }, { unique: true }),
        collection("sessions").createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
        collection("products").createIndex({ id: 1 }, { unique: true }),
        collection("products").createIndex({ slug: 1 }, { unique: true }),
        collection("products").createIndex({ status: 1 }),
        collection("orders").createIndex({ id: 1 }, { unique: true }),
        collection("orders").createIndex({ user_id: 1 }),
        collection("orders").createIndex({ idempotency_key: 1 }, { unique: true }),
        collection("orders").createIndex({ payment_id: 1 }, { unique: true, sparse: true }),
        collection("orders").createIndex({ provider_order_id: 1 }, { unique: true, sparse: true }),
        collection("wishlist").createIndex({ user_id: 1, product_id: 1 }, { unique: true }),
        collection("addresses").createIndex({ user_id: 1 }, { unique: true }),
        collection("carts").createIndex({ user_id: 1 }, { unique: true }),
        collection("password_resets").createIndex({ email: 1 }, { unique: true }),
        collection("settings").createIndex({ id: 1 }, { unique: true }),
        collection("subscribers").createIndex({ email: 1 }, { unique: true }),
        collection("product_views").createIndex({ id: 1 }, { unique: true }),
        collection("product_views").createIndex({ product_id: 1, viewed_at: 1 }),
      ]);
    })().catch((err) => {
      initPromise = undefined;
      throw err;
    });
  }
  await initPromise;
}

export const mongoQuery = (...args) => adapter()( ...args);
export async function mongoTransaction(fn) {
  const session = client.startSession();
  try {
    return await session.withTransaction(() => fn(adapter(session)));
  } finally {
    await session.endSession();
  }
}
export async function closeMongo() {
  initPromise = undefined;
  if (client) await client.close();
  client = undefined;
  database = undefined;
}
