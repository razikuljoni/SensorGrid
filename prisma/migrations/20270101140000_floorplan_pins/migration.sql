-- Floorplan pins (SensorGrid expansion step 5).
-- Additive only: two nullable columns on "Device". Existing rows keep NULL
-- (unplaced) and the Floorplan screen falls back to a deterministic spot
-- inside the device's room until the pin is dragged into place.
-- Room rectangles and the optional floor background image URL live in the
-- existing Location.metadata JSON, so no Location change is needed.
-- Safe to apply on a live database; rollback = drop the two columns.

ALTER TABLE "Device" ADD COLUMN "floorplanX" DOUBLE PRECISION;
ALTER TABLE "Device" ADD COLUMN "floorplanY" DOUBLE PRECISION;
