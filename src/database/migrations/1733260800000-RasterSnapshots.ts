import { MigrationInterface, QueryRunner } from 'typeorm';

export class RasterSnapshots1733260800000 implements MigrationInterface {
  name = 'RasterSnapshots1733260800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create raster_snapshots table for storing historical satellite imagery metadata
    await queryRunner.query(`
      CREATE TABLE "raster_snapshots" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "provider" varchar(50) NOT NULL,
        "layer" varchar(100) NOT NULL,
        "captured_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "bbox" varchar(100) NOT NULL,
        "width" integer NOT NULL,
        "height" integer NOT NULL,
        "file_path" varchar(500),
        "file_size_bytes" integer,
        "image_data" bytea,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_raster_snapshots" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_raster_snapshots_provider_layer_captured_bbox"
          UNIQUE ("provider", "layer", "captured_at", "bbox")
      )
    `);

    // Create indexes for efficient queries
    await queryRunner.query(`
      CREATE INDEX "IDX_raster_snapshots_provider_layer"
      ON "raster_snapshots" ("provider", "layer")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_raster_snapshots_captured_at"
      ON "raster_snapshots" ("captured_at")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_raster_snapshots_provider_layer_captured"
      ON "raster_snapshots" ("provider", "layer", "captured_at" DESC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_raster_snapshots_provider_layer_captured"`);
    await queryRunner.query(`DROP INDEX "IDX_raster_snapshots_captured_at"`);
    await queryRunner.query(`DROP INDEX "IDX_raster_snapshots_provider_layer"`);
    await queryRunner.query(`DROP TABLE "raster_snapshots"`);
  }
}
