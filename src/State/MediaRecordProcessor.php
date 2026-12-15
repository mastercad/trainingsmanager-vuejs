<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Devices;
use App\Entity\Exercises;
use App\Service\FileUploader;
use App\Service\UserProvider;
use Doctrine\DBAL\Connection;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

/** @implements ProcessorInterface<Devices|Exercises, Devices|Exercises> */
final class MediaRecordProcessor implements ProcessorInterface
{
    /** @param ProcessorInterface<Devices|Exercises, Devices|Exercises> $persistProcessor */
    public function __construct(
        #[Autowire(service: 'api_platform.doctrine.orm.state.persist_processor')]
        private readonly ProcessorInterface $persistProcessor,
        private readonly FileUploader $fileUploader,
        private readonly UserProvider $userProvider,
        private readonly Connection $database,
    ) {
    }

    /**
     * @param array<string, mixed> $uriVariables
     * @param array<string, mixed> $context
     */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): mixed
    {
        if (
            $data instanceof Exercises && $data->getMovementPattern() !== null
            && ! $this->database->fetchOne('SELECT 1 FROM movement_patterns WHERE id = ?', [$data->getMovementPattern()])
        ) {
            throw new UnprocessableEntityHttpException('Das gewählte Bewegungsmuster ist nicht vorhanden.');
        }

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
