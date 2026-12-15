<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Devices;
use App\Entity\Exercises;
use App\Service\FileUploader;
use App\Service\UserProvider;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/** @implements ProcessorInterface<Devices|Exercises, Devices|Exercises> */
final class MediaRecordProcessor implements ProcessorInterface
{
    /** @param ProcessorInterface<Devices|Exercises, Devices|Exercises> $persistProcessor */
    public function __construct(
        #[Autowire(service: 'api_platform.doctrine.orm.state.persist_processor')]
        private readonly ProcessorInterface $persistProcessor,
        private readonly FileUploader $fileUploader,
        private readonly UserProvider $userProvider,
    ) {
    }

    /**
     * @param array<string, mixed> $uriVariables
     * @param array<string, mixed> $context
     */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): mixed
    {
        $record = $this->persistProcessor->process($data, $operation, $uriVariables, $context);
        $user = $this->userProvider->provide();

        if ($user !== null && ($record instanceof Devices || $record instanceof Exercises)) {
            $this->fileUploader->moveAllUploadedFiles(
                $user->getUserIdentifier(),
                $record instanceof Devices ? 'devices' : 'exercises',
                $record->getId(),
            );
        }

        return $record;
    }
}
