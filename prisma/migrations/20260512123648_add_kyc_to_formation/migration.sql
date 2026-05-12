-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_CompanyFormation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "proposedName" TEXT NOT NULL,
    "nameAvailable" BOOLEAN,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "companyNumber" TEXT,
    "currentStep" INTEGER NOT NULL DEFAULT 0,
    "registeredOfficeLine1" TEXT,
    "registeredOfficeLine2" TEXT,
    "registeredOfficeCity" TEXT,
    "registeredOfficePostcode" TEXT,
    "sicCodes" TEXT NOT NULL DEFAULT '',
    "shareCapital" INTEGER,
    "directors" JSONB,
    "shareholders" JSONB,
    "kycStatus" TEXT NOT NULL DEFAULT 'pending',
    "kycData" JSONB,
    "kycSubmittedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CompanyFormation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_CompanyFormation" ("companyNumber", "createdAt", "currentStep", "directors", "id", "nameAvailable", "proposedName", "registeredOfficeCity", "registeredOfficeLine1", "registeredOfficeLine2", "registeredOfficePostcode", "shareCapital", "shareholders", "sicCodes", "status", "updatedAt", "userId") SELECT "companyNumber", "createdAt", "currentStep", "directors", "id", "nameAvailable", "proposedName", "registeredOfficeCity", "registeredOfficeLine1", "registeredOfficeLine2", "registeredOfficePostcode", "shareCapital", "shareholders", "sicCodes", "status", "updatedAt", "userId" FROM "CompanyFormation";
DROP TABLE "CompanyFormation";
ALTER TABLE "new_CompanyFormation" RENAME TO "CompanyFormation";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
