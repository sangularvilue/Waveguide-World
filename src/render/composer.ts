/**
 * Page container setup — 4 image tiles (200×100 each) in a 2×2 grid.
 * Same proven pattern as backgammon.
 */

import {
  CreateStartUpPageContainer,
  ImageContainerProperty,
} from '@evenrealities/even_hub_sdk';
import {
  IMAGE_WIDTH, IMAGE_HEIGHT,
  BOARD_DISPLAY_X, BOARD_DISPLAY_Y,
  CONTAINER_ID_TL, CONTAINER_ID_TR, CONTAINER_ID_BL, CONTAINER_ID_BR,
  CONTAINER_NAME_TL, CONTAINER_NAME_TR, CONTAINER_NAME_BL, CONTAINER_NAME_BR,
} from '../../shared/constants';

function buildImageTiles(): ImageContainerProperty[] {
  return [
    new ImageContainerProperty({
      xPosition: BOARD_DISPLAY_X,
      yPosition: BOARD_DISPLAY_Y,
      width: IMAGE_WIDTH,
      height: IMAGE_HEIGHT,
      containerID: CONTAINER_ID_TL,
      containerName: CONTAINER_NAME_TL,
    }),
    new ImageContainerProperty({
      xPosition: BOARD_DISPLAY_X + IMAGE_WIDTH,
      yPosition: BOARD_DISPLAY_Y,
      width: IMAGE_WIDTH,
      height: IMAGE_HEIGHT,
      containerID: CONTAINER_ID_TR,
      containerName: CONTAINER_NAME_TR,
    }),
    new ImageContainerProperty({
      xPosition: BOARD_DISPLAY_X,
      yPosition: BOARD_DISPLAY_Y + IMAGE_HEIGHT,
      width: IMAGE_WIDTH,
      height: IMAGE_HEIGHT,
      containerID: CONTAINER_ID_BL,
      containerName: CONTAINER_NAME_BL,
    }),
    new ImageContainerProperty({
      xPosition: BOARD_DISPLAY_X + IMAGE_WIDTH,
      yPosition: BOARD_DISPLAY_Y + IMAGE_HEIGHT,
      width: IMAGE_WIDTH,
      height: IMAGE_HEIGHT,
      containerID: CONTAINER_ID_BR,
      containerName: CONTAINER_NAME_BR,
    }),
  ];
}

export function composeStartupPage(): CreateStartUpPageContainer {
  const imageObjects = buildImageTiles();
  return new CreateStartUpPageContainer({
    containerTotalNum: imageObjects.length,
    imageObject: imageObjects,
  });
}

/** Container info for iterating when sending image updates. */
export const TILE_CONTAINERS = [
  { id: CONTAINER_ID_TL, name: CONTAINER_NAME_TL, offX: 0, offY: 0 },
  { id: CONTAINER_ID_TR, name: CONTAINER_NAME_TR, offX: IMAGE_WIDTH, offY: 0 },
  { id: CONTAINER_ID_BL, name: CONTAINER_NAME_BL, offX: 0, offY: IMAGE_HEIGHT },
  { id: CONTAINER_ID_BR, name: CONTAINER_NAME_BR, offX: IMAGE_WIDTH, offY: IMAGE_HEIGHT },
] as const;
