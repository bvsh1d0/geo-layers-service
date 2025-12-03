import { MigrationInterface, QueryRunner } from 'typeorm';

export class WeatherCache1733261400000 implements MigrationInterface {
  name = 'WeatherCache1733261400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create monitored_locations table for tracking weather locations
    await queryRunner.query(`
      CREATE TABLE "monitored_locations" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" varchar(100) NOT NULL,
        "location_key" varchar(50) NOT NULL,
        "latitude" decimal(9,6) NOT NULL,
        "longitude" decimal(9,6) NOT NULL,
        "source_type" varchar(50),
        "source_id" uuid,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_monitored_locations" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_monitored_locations_key" UNIQUE ("location_key")
      )
    `);

    // Create weather_cache table for storing historical weather data
    await queryRunner.query(`
      CREATE TABLE "weather_cache" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "location_id" uuid NOT NULL,
        "date" date NOT NULL,
        "hourly_data" jsonb,
        "daily_data" jsonb,
        "data_hash" varchar(64),
        "fetched_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_weather_cache" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_weather_cache_location_date" UNIQUE ("location_id", "date"),
        CONSTRAINT "FK_weather_cache_location" FOREIGN KEY ("location_id")
          REFERENCES "monitored_locations" ("id") ON DELETE CASCADE
      )
    `);

    // Create indexes
    await queryRunner.query(`
      CREATE INDEX "IDX_monitored_locations_active"
      ON "monitored_locations" ("is_active")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_monitored_locations_source"
      ON "monitored_locations" ("source_type", "source_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_weather_cache_location_date"
      ON "weather_cache" ("location_id", "date" DESC)
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_weather_cache_date"
      ON "weather_cache" ("date")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_weather_cache_date"`);
    await queryRunner.query(`DROP INDEX "IDX_weather_cache_location_date"`);
    await queryRunner.query(`DROP INDEX "IDX_monitored_locations_source"`);
    await queryRunner.query(`DROP INDEX "IDX_monitored_locations_active"`);
    await queryRunner.query(`DROP TABLE "weather_cache"`);
    await queryRunner.query(`DROP TABLE "monitored_locations"`);
  }
}
