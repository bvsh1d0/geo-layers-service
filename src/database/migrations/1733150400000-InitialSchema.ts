import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1733150400000 implements MigrationInterface {
  name = 'InitialSchema1733150400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Enable PostGIS extension
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS postgis`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

    // Create external_layer_sources table
    await queryRunner.query(`
      CREATE TABLE "external_layer_sources" (
        "id" SMALLSERIAL NOT NULL,
        "provider_key" VARCHAR(50) NOT NULL,
        "display_name" VARCHAR(100) NOT NULL,
        "geometry_type" VARCHAR(20) NOT NULL,
        "update_frequency" VARCHAR(20) NOT NULL,
        "is_dynamic" BOOLEAN NOT NULL DEFAULT true,
        "feature_id_field" VARCHAR(100),
        "data_retention_days" INTEGER,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_external_layer_sources" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_external_layer_sources_provider_key" UNIQUE ("provider_key")
      )
    `);

    // Insert initial layer sources
    await queryRunner.query(`
      INSERT INTO "external_layer_sources"
        ("provider_key", "display_name", "geometry_type", "update_frequency", "is_dynamic", "feature_id_field")
      VALUES
        ('volcanoes', 'Holocene Volcanoes', 'Point', 'monthly', false, 'vnum'),
        ('active_volcanoes', 'Active Volcanoes', 'Point', 'daily', true, 'vnum'),
        ('wildfires', 'NASA FIRMS Wildfires', 'Point', 'daily', true, NULL),
        ('earthquakes', 'USGS Earthquakes', 'Point', 'realtime', true, 'id'),
        ('active_storms', 'Active Hurricanes/Storms', 'Polygon', 'daily', true, 'stormid'),
        ('recent_storms', 'Recent Storms', 'Polygon', 'weekly', false, 'stormid'),
        ('buoys_latest', 'NOAA Buoys Latest', 'Point', 'hourly', true, 'station_id'),
        ('buoys_recent', 'NOAA Buoys Recent', 'Point', 'daily', false, 'station_id'),
        ('nws_weather_stations', 'NWS Weather Stations', 'Point', 'weekly', false, 'station_id'),
        ('azos_weather_network', 'AZOS Weather Network', 'Point', 'weekly', false, 'station_id'),
        ('wis2_stations', 'WIS2 Weather Stations', 'Point', 'daily', true, 'wigos_id'),
        ('global_flights', 'OpenSky Global Flights', 'Point', 'realtime', true, 'icao24'),
        ('live_flights', 'Airplanes Live', 'Point', 'realtime', true, 'hex'),
        ('flight_schedule', 'AeroDataBox Schedule', 'Point', 'on_demand', true, 'callsign')
    `);

    // Create raw_snapshots table
    await queryRunner.query(`
      CREATE TABLE "raw_snapshots" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "source_id" SMALLINT NOT NULL,
        "snapshot_date" DATE NOT NULL,
        "snapshot_time" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "feature_count" INTEGER NOT NULL DEFAULT 0,
        "raw_data" JSONB NOT NULL,
        "data_hash" BYTEA NOT NULL,
        "file_size_bytes" INTEGER NOT NULL,
        "fetch_duration_ms" INTEGER,
        "is_compressed" BOOLEAN NOT NULL DEFAULT false,
        "compression_ratio" NUMERIC(5,2),
        "metadata" JSONB,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_raw_snapshots" PRIMARY KEY ("id"),
        CONSTRAINT "FK_raw_snapshots_source" FOREIGN KEY ("source_id")
          REFERENCES "external_layer_sources"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_raw_snapshots_source_date"
        ON "raw_snapshots" ("source_id", "snapshot_date" DESC)
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_raw_snapshots_date"
        ON "raw_snapshots" ("snapshot_date" DESC)
    `);

    // Create geo_features table
    await queryRunner.query(`
      CREATE TABLE "geo_features" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "source_id" SMALLINT NOT NULL,
        "external_id" VARCHAR(255),
        "geometry" geometry(Geometry, 4326) NOT NULL,
        "properties" JSONB NOT NULL,
        "properties_hash" BYTEA NOT NULL,
        "first_seen_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "last_seen_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "last_updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "version" INTEGER NOT NULL DEFAULT 1,
        "is_active" BOOLEAN NOT NULL DEFAULT true,
        CONSTRAINT "PK_geo_features" PRIMARY KEY ("id"),
        CONSTRAINT "FK_geo_features_source" FOREIGN KEY ("source_id")
          REFERENCES "external_layer_sources"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_geo_features_geometry"
        ON "geo_features" USING GIST ("geometry")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_geo_features_external_id"
        ON "geo_features" ("source_id", "external_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_geo_features_active"
        ON "geo_features" ("source_id", "is_active")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_geo_features_last_seen"
        ON "geo_features" ("last_seen_at" DESC)
    `);

    // Create daily_aggregates table
    await queryRunner.query(`
      CREATE TABLE "daily_aggregates" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "source_id" SMALLINT NOT NULL,
        "aggregate_date" DATE NOT NULL,
        "feature_count" INTEGER NOT NULL DEFAULT 0,
        "new_features" INTEGER NOT NULL DEFAULT 0,
        "updated_features" INTEGER NOT NULL DEFAULT 0,
        "removed_features" INTEGER NOT NULL DEFAULT 0,
        "bbox" geometry(Polygon, 4326),
        "centroid" geometry(Point, 4326),
        "statistics" JSONB,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_daily_aggregates" PRIMARY KEY ("id"),
        CONSTRAINT "FK_daily_aggregates_source" FOREIGN KEY ("source_id")
          REFERENCES "external_layer_sources"("id") ON DELETE CASCADE,
        CONSTRAINT "UQ_daily_aggregates_source_date" UNIQUE ("source_id", "aggregate_date")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_daily_aggregates_source_date"
        ON "daily_aggregates" ("source_id", "aggregate_date" DESC)
    `);

    // Create api_keys table
    await queryRunner.query(`
      CREATE TABLE "api_keys" (
        "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
        "key_hash" VARCHAR(64) NOT NULL,
        "prefix" VARCHAR(8) NOT NULL,
        "name" VARCHAR(255) NOT NULL,
        "description" TEXT,
        "client_type" VARCHAR(20) NOT NULL,
        "permissions" TEXT[],
        "rate_limit_per_minute" INTEGER NOT NULL DEFAULT 60,
        "rate_limit_per_day" INTEGER NOT NULL DEFAULT 10000,
        "allowed_origins" TEXT[],
        "allowed_ips" TEXT[],
        "last_used_at" TIMESTAMPTZ,
        "request_count" BIGINT NOT NULL DEFAULT 0,
        "is_active" BOOLEAN NOT NULL DEFAULT true,
        "expires_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_api_keys" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_api_keys_key_hash" UNIQUE ("key_hash")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_api_keys_hash" ON "api_keys" ("key_hash")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_api_keys_active" ON "api_keys" ("is_active")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "api_keys"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "daily_aggregates"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "geo_features"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "raw_snapshots"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "external_layer_sources"`);
  }
}
