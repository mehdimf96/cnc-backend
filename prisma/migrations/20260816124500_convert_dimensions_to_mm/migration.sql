-- Convert stored dimensions from centimeters to millimeters
UPDATE "sheets" SET "width" = "width" * 10, "height" = "height" * 10;
UPDATE "sheet_pieces" SET "width" = "width" * 10, "height" = "height" * 10;
UPDATE "withdrawals"
SET
  "requested_width" = "requested_width" * 10,
  "requested_height" = "requested_height" * 10,
  "actual_width" = "actual_width" * 10,
  "actual_height" = "actual_height" * 10;
