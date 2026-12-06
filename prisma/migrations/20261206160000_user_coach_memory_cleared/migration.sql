-- #84, D61: when the user last cleared what the coach remembers. Additive and nullable.
ALTER TABLE "User" ADD COLUMN "coachMemoryClearedAt" TIMESTAMP(3);
