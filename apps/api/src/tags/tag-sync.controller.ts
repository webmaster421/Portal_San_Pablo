import {
  BadRequestException,
  Body,
  Controller,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { HmacAuthGuard } from "../products/sync/hmac-auth.guard";
import type { SyncTagInput } from "./dto/sync-tag.dto";
import { TagsService } from "./tags.service";

@Controller("sync")
export class TagSyncController {
  constructor(private readonly tagsService: TagsService) {}

  @Post("tags")
  @UseGuards(HmacAuthGuard)
  async syncTag(@Body() data: SyncTagInput) {
    if (!data.payloadId) {
      throw new BadRequestException("payloadId es obligatorio");
    }
    if (!data.name || !data.slug) {
      throw new BadRequestException("name y slug son campos obligatorios");
    }

    const result = await this.tagsService.upsertTag(data);

    return {
      synced: true,
      payloadId: data.payloadId,
      tagId: result.id,
      action: "upserted",
      timestamp: new Date().toISOString(),
    };
  }

  @Patch("tags/:payloadId/deactivate")
  @UseGuards(HmacAuthGuard)
  async deactivateTag(@Param("payloadId") payloadId: string) {
    const payloadIdNum = Number(payloadId);
    if (!Number.isFinite(payloadIdNum)) {
      throw new BadRequestException("El payloadId debe ser un número válido");
    }

    const deactivated = await this.tagsService.deactivateTag(payloadIdNum);
    return {
      synced: true,
      payloadId: payloadIdNum,
      action: deactivated ? "deactivated" : "not_found",
      timestamp: new Date().toISOString(),
    };
  }
}
