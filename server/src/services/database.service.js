export async function ensureIndexes(database) {
  await Promise.all([
    database.collection("shops").createIndex({ slug: 1 }, { unique: true }),
    database.collection("shops").createIndex({ ownerId: 1, createdAt: -1 }),
    database.collection("products").createIndex({ shopId: 1, createdAt: -1 }),
    database.collection("products").createIndex({ shopId: 1, category: 1 }),
    database.collection("products").createIndex(
      { shopId: 1, sku: 1 },
      { unique: true, partialFilterExpression: { sku: { $type: "string" } } },
    ),
<<<<<<< HEAD
    database.collection("orders").createIndex({ buyerId: 1, createdAt: -1 }),
    database.collection("conversations").createIndex({ shopId: 1, customerId: 1 }, { unique: true }),
    database.collection("conversations").createIndex({ shopId: 1, updatedAt: -1 }),
=======
    database.collection("orders").createIndex({ customerId: 1, createdAt: -1 }),
    database.collection("orders").createIndex({ shopId: 1, createdAt: -1 }),
>>>>>>> dc7e696134eec716d9ecde8e5b30454191905176
  ]);
}
