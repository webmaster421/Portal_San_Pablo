import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module";
import { TagSyncController } from "./tag-sync.controller";
import { TagsController } from "./tags.controller";
import { TagsService } from "./tags.service";

@Module({
  imports: [PrismaModule],
  controllers: [TagsController, TagSyncController],
  providers: [TagsService],
  exports: [TagsService],
})
export class TagsModule {}
