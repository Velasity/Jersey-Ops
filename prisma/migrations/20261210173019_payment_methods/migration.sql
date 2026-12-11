-- CreateTable
CREATE TABLE "PaymentMethod" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "provider" TEXT NOT NULL,
    "accountName" TEXT,
    "paymentUrl" TEXT,
    "qrStorageKey" TEXT,
    "qrFileName" TEXT,
    "qrMimeType" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "PaymentMethod_qrStorageKey_key" ON "PaymentMethod"("qrStorageKey");

-- CreateIndex
CREATE INDEX "PaymentMethod_createdAt_idx" ON "PaymentMethod"("createdAt");
