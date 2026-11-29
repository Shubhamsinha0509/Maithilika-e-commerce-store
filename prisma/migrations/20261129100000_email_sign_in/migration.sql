-- Customers can sign in with an email code as well as Google.
ALTER TABLE "Customer" ALTER COLUMN "googleId" DROP NOT NULL;
UPDATE "Customer" SET "email" = lower("email");
CREATE UNIQUE INDEX "Customer_email_key" ON "Customer"("email");

CREATE TABLE "LoginCode" (
    "email" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LoginCode_pkey" PRIMARY KEY ("email")
);
