export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.18';
  };
  public: {
    Tables: {
      ActitityTypes: {
        Row: {
          createdAt: string;
          createdBy: string;
          icon: string;
          id: number;
          name: string;
          updatedAt: string | null;
          updatedBy: string | null;
        };
        ComputedFields: never;
        Insert: {
          createdAt: string;
          createdBy: string;
          icon: string;
          id?: number;
          name: string;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Update: {
          createdAt?: string;
          createdBy?: string;
          icon?: string;
          id?: number;
          name?: string;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Relationships: [];
      };
      Activities: {
        Row: {
          body: string | null;
          businessId: number | null;
          caseId: number | null;
          category: string;
          clientId: number | null;
          createdAt: string;
          createdBy: string;
          entity: string | null;
          entityId: number | null;
          fromStatus: string | null;
          id: number;
          occurredAt: string;
          staffId: number | null;
          title: string;
          toStatus: string | null;
          typeId: number | null;
          updatedAt: string | null;
          updatedBy: string | null;
        };
        ComputedFields: never;
        Insert: {
          body?: string | null;
          businessId?: number | null;
          caseId?: number | null;
          category?: string;
          clientId?: number | null;
          createdAt: string;
          createdBy: string;
          entity?: string | null;
          entityId?: number | null;
          fromStatus?: string | null;
          id?: number;
          occurredAt?: string;
          staffId?: number | null;
          title: string;
          toStatus?: string | null;
          typeId?: number | null;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Update: {
          body?: string | null;
          businessId?: number | null;
          caseId?: number | null;
          category?: string;
          clientId?: number | null;
          createdAt?: string;
          createdBy?: string;
          entity?: string | null;
          entityId?: number | null;
          fromStatus?: string | null;
          id?: number;
          occurredAt?: string;
          staffId?: number | null;
          title?: string;
          toStatus?: string | null;
          typeId?: number | null;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'activities_businessid_fkey';
            columns: ['businessId'];
            isOneToOne: false;
            referencedRelation: 'Businesses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'Activities_caseId_fkey';
            columns: ['caseId'];
            isOneToOne: false;
            referencedRelation: 'Cases';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'activities_clientid_fkey';
            columns: ['clientId'];
            isOneToOne: false;
            referencedRelation: 'Clients';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'Activities_staffId_fkey';
            columns: ['staffId'];
            isOneToOne: false;
            referencedRelation: 'Staff';
            referencedColumns: ['id'];
          },
        ];
      };
      Appointments: {
        Row: {
          accountName: string;
          clientId: number | null;
          clientSquareId: string;
          createdAt: string;
          createdBy: string;
          creatorType: string;
          durationMinutes: number;
          endAt: string;
          id: number;
          service: string;
          squareId: string | null;
          staffId: number;
          startAt: string;
          status: string;
          updatedAt: string | null;
          updatedBy: string | null;
        };
        ComputedFields: never;
        Insert: {
          accountName: string;
          clientId?: number | null;
          clientSquareId: string;
          createdAt: string;
          createdBy: string;
          creatorType: string;
          durationMinutes: number;
          endAt: string;
          id?: number;
          service: string;
          squareId?: string | null;
          staffId: number;
          startAt: string;
          status: string;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Update: {
          accountName?: string;
          clientId?: number | null;
          clientSquareId?: string;
          createdAt?: string;
          createdBy?: string;
          creatorType?: string;
          durationMinutes?: number;
          endAt?: string;
          id?: number;
          service?: string;
          squareId?: string | null;
          staffId?: number;
          startAt?: string;
          status?: string;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'appointments_clientid_fkey';
            columns: ['clientId'];
            isOneToOne: false;
            referencedRelation: 'Clients';
            referencedColumns: ['id'];
          },
        ];
      };
      AppSettings: {
        Row: {
          key: string;
          updatedAt: string;
          updatedBy: string | null;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          key: string;
          updatedAt?: string;
          updatedBy?: string | null;
          value: NonNullable<Json>;
        };
        Update: {
          key?: string;
          updatedAt?: string;
          updatedBy?: string | null;
          value?: NonNullable<Json>;
        };
        Relationships: [];
      };
      Businesses: {
        Row: {
          address: string;
          city: string;
          createdAt: string;
          createdBy: string;
          ein: string;
          establishedAt: string;
          id: number;
          name: string;
          reconciledThrough: string | null;
          squareId: string | null;
          state: string;
          typeId: number;
          updatedAt: string | null;
          updatedBy: string | null;
          zipCode: string;
        };
        ComputedFields: never;
        Insert: {
          address: string;
          city: string;
          createdAt: string;
          createdBy: string;
          ein: string;
          establishedAt: string;
          id?: number;
          name: string;
          reconciledThrough?: string | null;
          squareId?: string | null;
          state: string;
          typeId: number;
          updatedAt?: string | null;
          updatedBy?: string | null;
          zipCode: string;
        };
        Update: {
          address?: string;
          city?: string;
          createdAt?: string;
          createdBy?: string;
          ein?: string;
          establishedAt?: string;
          id?: number;
          name?: string;
          reconciledThrough?: string | null;
          squareId?: string | null;
          state?: string;
          typeId?: number;
          updatedAt?: string | null;
          updatedBy?: string | null;
          zipCode?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'businesses_typeid_fkey';
            columns: ['typeId'];
            isOneToOne: false;
            referencedRelation: 'BusinessTypes';
            referencedColumns: ['id'];
          },
        ];
      };
      BusinessTypes: {
        Row: {
          createdAt: string;
          createdBy: string;
          id: number;
          name: string;
          updatedAt: string | null;
          updatedBy: string | null;
        };
        ComputedFields: never;
        Insert: {
          createdAt: string;
          createdBy: string;
          id?: number;
          name: string;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Update: {
          createdAt?: string;
          createdBy?: string;
          id?: number;
          name?: string;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Relationships: [];
      };
      Cases: {
        Row: {
          businessId: number | null;
          clientId: number | null;
          closedAt: string | null;
          createdAt: string;
          createdBy: string;
          dueAt: string | null;
          id: number;
          nextStep: string | null;
          openedAt: string;
          serviceId: number;
          staffId: number | null;
          stageChangedAt: string;
          stageId: number;
          updatedAt: string | null;
          updatedBy: string | null;
        };
        ComputedFields: never;
        Insert: {
          businessId?: number | null;
          clientId?: number | null;
          closedAt?: string | null;
          createdAt?: string;
          createdBy: string;
          dueAt?: string | null;
          id?: number;
          nextStep?: string | null;
          openedAt?: string;
          serviceId: number;
          staffId?: number | null;
          stageChangedAt?: string;
          stageId: number;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Update: {
          businessId?: number | null;
          clientId?: number | null;
          closedAt?: string | null;
          createdAt?: string;
          createdBy?: string;
          dueAt?: string | null;
          id?: number;
          nextStep?: string | null;
          openedAt?: string;
          serviceId?: number;
          staffId?: number | null;
          stageChangedAt?: string;
          stageId?: number;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'Cases_businessId_fkey';
            columns: ['businessId'];
            isOneToOne: false;
            referencedRelation: 'Businesses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'Cases_clientId_fkey';
            columns: ['clientId'];
            isOneToOne: false;
            referencedRelation: 'Clients';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'Cases_serviceId_fkey';
            columns: ['serviceId'];
            isOneToOne: false;
            referencedRelation: 'Services';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'Cases_staffId_fkey';
            columns: ['staffId'];
            isOneToOne: false;
            referencedRelation: 'Staff';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'Cases_stageId_fkey';
            columns: ['stageId'];
            isOneToOne: false;
            referencedRelation: 'ServiceStages';
            referencedColumns: ['id'];
          },
        ];
      };
      ChatMessageLinks: {
        Row: {
          entityId: number;
          entityType: string;
          id: number;
          messageId: number;
          source: string;
        };
        ComputedFields: never;
        Insert: {
          entityId: number;
          entityType: string;
          id?: never;
          messageId: number;
          source?: string;
        };
        Update: {
          entityId?: number;
          entityType?: string;
          id?: never;
          messageId?: number;
          source?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'ChatMessageLinks_messageId_fkey';
            columns: ['messageId'];
            isOneToOne: false;
            referencedRelation: 'ChatMessages';
            referencedColumns: ['id'];
          },
        ];
      };
      ChatMessages: {
        Row: {
          body: string;
          clientKey: string | null;
          conversationId: number;
          createdAt: string;
          deletedAt: string | null;
          editedAt: string | null;
          id: number;
          kind: string;
          mentionedStaffIds: number[];
          senderStaffId: number | null;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          clientKey?: string | null;
          conversationId: number;
          createdAt?: string;
          deletedAt?: string | null;
          editedAt?: string | null;
          id?: never;
          kind?: string;
          mentionedStaffIds?: number[];
          senderStaffId?: number | null;
        };
        Update: {
          body?: string;
          clientKey?: string | null;
          conversationId?: number;
          createdAt?: string;
          deletedAt?: string | null;
          editedAt?: string | null;
          id?: never;
          kind?: string;
          mentionedStaffIds?: number[];
          senderStaffId?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'ChatMessages_conversationId_fkey';
            columns: ['conversationId'];
            isOneToOne: false;
            referencedRelation: 'Conversations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'ChatMessages_senderStaffId_fkey';
            columns: ['senderStaffId'];
            isOneToOne: false;
            referencedRelation: 'Staff';
            referencedColumns: ['id'];
          },
        ];
      };
      ClientBusiness: {
        Row: {
          businessId: number;
          clientId: number;
          createdAt: string;
          createdBy: string;
          id: number;
          updatedAt: string | null;
          updatedBy: string | null;
        };
        ComputedFields: never;
        Insert: {
          businessId: number;
          clientId: number;
          createdAt: string;
          createdBy: string;
          id?: number;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Update: {
          businessId?: number;
          clientId?: number;
          createdAt?: string;
          createdBy?: string;
          id?: number;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'clientbusiness_businessid_fkey';
            columns: ['businessId'];
            isOneToOne: false;
            referencedRelation: 'Businesses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'clientbusiness_clientid_fkey';
            columns: ['clientId'];
            isOneToOne: false;
            referencedRelation: 'Clients';
            referencedColumns: ['id'];
          },
        ];
      };
      ClientDobBackup: {
        Row: {
          backedUpAt: string;
          clientId: number;
          dateOfBirth: string;
          id: number;
        };
        ComputedFields: never;
        Insert: {
          backedUpAt?: string;
          clientId: number;
          dateOfBirth: string;
          id?: never;
        };
        Update: {
          backedUpAt?: string;
          clientId?: number;
          dateOfBirth?: string;
          id?: never;
        };
        Relationships: [];
      };
      ClientRelatives: {
        Row: {
          clientId: number;
          createdAt: string;
          createdBy: string;
          id: number;
          relatedClientId: number;
          relationship: string;
          updatedAt: string | null;
          updatedBy: string | null;
        };
        ComputedFields: never;
        Insert: {
          clientId: number;
          createdAt: string;
          createdBy: string;
          id?: number;
          relatedClientId: number;
          relationship: string;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Update: {
          clientId?: number;
          createdAt?: string;
          createdBy?: string;
          id?: number;
          relatedClientId?: number;
          relationship?: string;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'clientrelationships_clientid_fkey';
            columns: ['clientId'];
            isOneToOne: false;
            referencedRelation: 'Clients';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'clientrelationships_relatedclientid_fkey';
            columns: ['relatedClientId'];
            isOneToOne: false;
            referencedRelation: 'Clients';
            referencedColumns: ['id'];
          },
        ];
      };
      Clients: {
        Row: {
          address: string;
          city: string;
          createdAt: string;
          createdBy: string;
          dateOfBirth: string;
          firstName: string;
          flag: string | null;
          id: number;
          lastName: string;
          squareId: string | null;
          ssnLastFour: string;
          state: string;
          updatedAt: string | null;
          updatedBy: string | null;
          zipCode: number;
        };
        ComputedFields: never;
        Insert: {
          address: string;
          city: string;
          createdAt?: string;
          createdBy: string;
          dateOfBirth: string;
          firstName: string;
          flag?: string | null;
          id?: number;
          lastName: string;
          squareId?: string | null;
          ssnLastFour: string;
          state: string;
          updatedAt?: string | null;
          updatedBy?: string | null;
          zipCode: number;
        };
        Update: {
          address?: string;
          city?: string;
          createdAt?: string;
          createdBy?: string;
          dateOfBirth?: string;
          firstName?: string;
          flag?: string | null;
          id?: number;
          lastName?: string;
          squareId?: string | null;
          ssnLastFour?: string;
          state?: string;
          updatedAt?: string | null;
          updatedBy?: string | null;
          zipCode?: number;
        };
        Relationships: [];
      };
      Contacts: {
        Row: {
          businessId: number | null;
          clientId: number | null;
          contactType: string;
          contactValue: string;
          createdAt: string;
          createdBy: string;
          id: number;
          updatedAt: string | null;
          updatedBy: string | null;
        };
        ComputedFields: never;
        Insert: {
          businessId?: number | null;
          clientId?: number | null;
          contactType: string;
          contactValue: string;
          createdAt: string;
          createdBy: string;
          id?: number;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Update: {
          businessId?: number | null;
          clientId?: number | null;
          contactType?: string;
          contactValue?: string;
          createdAt?: string;
          createdBy?: string;
          id?: number;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'contacts_businessid_fkey';
            columns: ['businessId'];
            isOneToOne: false;
            referencedRelation: 'Businesses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'contacts_clientid_fkey';
            columns: ['clientId'];
            isOneToOne: false;
            referencedRelation: 'Clients';
            referencedColumns: ['id'];
          },
        ];
      };
      ConversationMembers: {
        Row: {
          addedByStaffId: number | null;
          conversationId: number;
          id: number;
          joinedAt: string;
          lastReadMessageId: number | null;
          leftAt: string | null;
          mutedAt: string | null;
          staffId: number;
        };
        ComputedFields: never;
        Insert: {
          addedByStaffId?: number | null;
          conversationId: number;
          id?: never;
          joinedAt?: string;
          lastReadMessageId?: number | null;
          leftAt?: string | null;
          mutedAt?: string | null;
          staffId: number;
        };
        Update: {
          addedByStaffId?: number | null;
          conversationId?: number;
          id?: never;
          joinedAt?: string;
          lastReadMessageId?: number | null;
          leftAt?: string | null;
          mutedAt?: string | null;
          staffId?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'ConversationMembers_addedByStaffId_fkey';
            columns: ['addedByStaffId'];
            isOneToOne: false;
            referencedRelation: 'Staff';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'ConversationMembers_conversationId_fkey';
            columns: ['conversationId'];
            isOneToOne: false;
            referencedRelation: 'Conversations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'ConversationMembers_staffId_fkey';
            columns: ['staffId'];
            isOneToOne: false;
            referencedRelation: 'Staff';
            referencedColumns: ['id'];
          },
        ];
      };
      Conversations: {
        Row: {
          createdAt: string;
          createdByStaffId: number | null;
          directKey: string | null;
          id: number;
          kind: string;
          lastMessageAt: string | null;
          title: string | null;
        };
        ComputedFields: never;
        Insert: {
          createdAt?: string;
          createdByStaffId?: number | null;
          directKey?: string | null;
          id?: never;
          kind: string;
          lastMessageAt?: string | null;
          title?: string | null;
        };
        Update: {
          createdAt?: string;
          createdByStaffId?: number | null;
          directKey?: string | null;
          id?: never;
          kind?: string;
          lastMessageAt?: string | null;
          title?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'Conversations_createdByStaffId_fkey';
            columns: ['createdByStaffId'];
            isOneToOne: false;
            referencedRelation: 'Staff';
            referencedColumns: ['id'];
          },
        ];
      };
      Logins: {
        Row: {
          businessId: number | null;
          clientId: number | null;
          createdAt: string;
          createdBy: string;
          id: number;
          label: string;
          note: string | null;
          password: string;
          updatedAt: string | null;
          updatedBy: string | null;
          url: string | null;
          username: string;
        };
        ComputedFields: never;
        Insert: {
          businessId?: number | null;
          clientId?: number | null;
          createdAt?: string;
          createdBy: string;
          id?: number;
          label: string;
          note?: string | null;
          password: string;
          updatedAt?: string | null;
          updatedBy?: string | null;
          url?: string | null;
          username: string;
        };
        Update: {
          businessId?: number | null;
          clientId?: number | null;
          createdAt?: string;
          createdBy?: string;
          id?: number;
          label?: string;
          note?: string | null;
          password?: string;
          updatedAt?: string | null;
          updatedBy?: string | null;
          url?: string | null;
          username?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'logins_businessid_fkey';
            columns: ['businessId'];
            isOneToOne: false;
            referencedRelation: 'Businesses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'logins_clientid_fkey';
            columns: ['clientId'];
            isOneToOne: false;
            referencedRelation: 'Clients';
            referencedColumns: ['id'];
          },
        ];
      };
      Logs: {
        Row: {
          createdAt: string;
          eventId: string;
          eventType: string;
          id: number;
          message: string;
          payload: NonNullable<Json>;
          statusCode: number | null;
        };
        ComputedFields: never;
        Insert: {
          createdAt?: string;
          eventId: string;
          eventType: string;
          id?: number;
          message: string;
          payload: NonNullable<Json>;
          statusCode?: number | null;
        };
        Update: {
          createdAt?: string;
          eventId?: string;
          eventType?: string;
          id?: number;
          message?: string;
          payload?: NonNullable<Json>;
          statusCode?: number | null;
        };
        Relationships: [];
      };
      Notes: {
        Row: {
          businessId: number | null;
          clientId: number | null;
          content: string;
          createdAt: string;
          createdBy: string;
          id: number;
          updatedAt: string | null;
          updatedBy: string | null;
        };
        ComputedFields: never;
        Insert: {
          businessId?: number | null;
          clientId?: number | null;
          content: string;
          createdAt: string;
          createdBy: string;
          id?: number;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Update: {
          businessId?: number | null;
          clientId?: number | null;
          content?: string;
          createdAt?: string;
          createdBy?: string;
          id?: number;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'notes_businessid_fkey';
            columns: ['businessId'];
            isOneToOne: false;
            referencedRelation: 'Businesses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notes_clientid_fkey';
            columns: ['clientId'];
            isOneToOne: false;
            referencedRelation: 'Clients';
            referencedColumns: ['id'];
          },
        ];
      };
      ProvidedServices: {
        Row: {
          businessId: number | null;
          clientId: number | null;
          createdAt: string;
          createdBy: string;
          id: number;
          serviceId: number;
          updatedAt: string | null;
          updatedBy: string | null;
        };
        ComputedFields: never;
        Insert: {
          businessId?: number | null;
          clientId?: number | null;
          createdAt?: string;
          createdBy: string;
          id?: number;
          serviceId: number;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Update: {
          businessId?: number | null;
          clientId?: number | null;
          createdAt?: string;
          createdBy?: string;
          id?: number;
          serviceId?: number;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'providedservices_businessid_fkey';
            columns: ['businessId'];
            isOneToOne: false;
            referencedRelation: 'Businesses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'providedservices_clientid_fkey';
            columns: ['clientId'];
            isOneToOne: false;
            referencedRelation: 'Clients';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'providedservices_serviceid_fkey';
            columns: ['serviceId'];
            isOneToOne: false;
            referencedRelation: 'Services';
            referencedColumns: ['id'];
          },
        ];
      };
      Services: {
        Row: {
          color: string | null;
          createdAt: string;
          createdBy: string;
          id: number;
          isActive: number;
          name: string | null;
          updatedAt: string | null;
          updatedBy: string | null;
        };
        ComputedFields: never;
        Insert: {
          color?: string | null;
          createdAt: string;
          createdBy: string;
          id?: number;
          isActive: number;
          name?: string | null;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Update: {
          color?: string | null;
          createdAt?: string;
          createdBy?: string;
          id?: number;
          isActive?: number;
          name?: string | null;
          updatedAt?: string | null;
          updatedBy?: string | null;
        };
        Relationships: [];
      };
      ServiceStages: {
        Row: {
          createdAt: string;
          createdBy: string;
          id: number;
          isTerminal: boolean;
          name: string;
          position: number;
          serviceId: number;
        };
        ComputedFields: never;
        Insert: {
          createdAt?: string;
          createdBy: string;
          id?: number;
          isTerminal?: boolean;
          name: string;
          position: number;
          serviceId: number;
        };
        Update: {
          createdAt?: string;
          createdBy?: string;
          id?: number;
          isTerminal?: boolean;
          name?: string;
          position?: number;
          serviceId?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'ServiceStages_serviceId_fkey';
            columns: ['serviceId'];
            isOneToOne: false;
            referencedRelation: 'Services';
            referencedColumns: ['id'];
          },
        ];
      };
      ServiceTaskTemplates: {
        Row: {
          assignStaffId: number | null;
          createdAt: string;
          createdBy: string;
          id: number;
          offsetDays: number;
          position: number;
          serviceId: number;
          stageId: number | null;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          assignStaffId?: number | null;
          createdAt?: string;
          createdBy: string;
          id?: number;
          offsetDays?: number;
          position?: number;
          serviceId: number;
          stageId?: number | null;
          title: string;
        };
        Update: {
          assignStaffId?: number | null;
          createdAt?: string;
          createdBy?: string;
          id?: number;
          offsetDays?: number;
          position?: number;
          serviceId?: number;
          stageId?: number | null;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'ServiceTaskTemplates_assignStaffId_fkey';
            columns: ['assignStaffId'];
            isOneToOne: false;
            referencedRelation: 'Staff';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'ServiceTaskTemplates_serviceId_fkey';
            columns: ['serviceId'];
            isOneToOne: false;
            referencedRelation: 'Services';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'ServiceTaskTemplates_stageId_fkey';
            columns: ['stageId'];
            isOneToOne: false;
            referencedRelation: 'ServiceStages';
            referencedColumns: ['id'];
          },
        ];
      };
      SquareCustomerMatches: {
        Row: {
          businessId: number | null;
          candidateClientIds: number[];
          clientId: number | null;
          createdAt: string;
          decidedAt: string | null;
          decidedBy: string | null;
          id: number;
          matchedOn: string | null;
          squareCustomerId: string;
          squareEmail: string | null;
          squareName: string;
          squarePhone: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          businessId?: number | null;
          candidateClientIds?: number[];
          clientId?: number | null;
          createdAt?: string;
          decidedAt?: string | null;
          decidedBy?: string | null;
          id?: never;
          matchedOn?: string | null;
          squareCustomerId: string;
          squareEmail?: string | null;
          squareName?: string;
          squarePhone?: string | null;
          status: string;
        };
        Update: {
          businessId?: number | null;
          candidateClientIds?: number[];
          clientId?: number | null;
          createdAt?: string;
          decidedAt?: string | null;
          decidedBy?: string | null;
          id?: never;
          matchedOn?: string | null;
          squareCustomerId?: string;
          squareEmail?: string | null;
          squareName?: string;
          squarePhone?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'SquareCustomerMatches_businessId_fkey';
            columns: ['businessId'];
            isOneToOne: false;
            referencedRelation: 'Businesses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'SquareCustomerMatches_clientId_fkey';
            columns: ['clientId'];
            isOneToOne: false;
            referencedRelation: 'Clients';
            referencedColumns: ['id'];
          },
        ];
      };
      Staff: {
        Row: {
          createdAt: string;
          createdBy: string;
          email: string | null;
          firstName: string;
          id: number;
          lastName: string;
          squareId: string | null;
          status: string;
          title: string;
          updatedAt: string | null;
          updatedBy: string | null;
          userId: string | null;
        };
        ComputedFields: never;
        Insert: {
          createdAt: string;
          createdBy: string;
          email?: string | null;
          firstName: string;
          id?: number;
          lastName: string;
          squareId?: string | null;
          status: string;
          title: string;
          updatedAt?: string | null;
          updatedBy?: string | null;
          userId?: string | null;
        };
        Update: {
          createdAt?: string;
          createdBy?: string;
          email?: string | null;
          firstName?: string;
          id?: number;
          lastName?: string;
          squareId?: string | null;
          status?: string;
          title?: string;
          updatedAt?: string | null;
          updatedBy?: string | null;
          userId?: string | null;
        };
        Relationships: [];
      };
      Tasks: {
        Row: {
          businessId: number | null;
          caseId: number | null;
          clientId: number | null;
          completedAt: string | null;
          content: string;
          createdAt: string;
          createdBy: string;
          createdByStaffId: number | null;
          details: string | null;
          dueAt: string | null;
          id: number;
          parentTaskId: number | null;
          previousTaskId: number | null;
          recurrenceFreq: string | null;
          recurrenceInterval: number;
          serviceId: number | null;
          staffId: number;
          stageChangedAt: string | null;
          stageId: number | null;
          status: string;
          title: string;
          updatedAt: string | null;
          updatedBy: string | null;
          waitingOn: string | null;
        };
        ComputedFields: never;
        Insert: {
          businessId?: number | null;
          caseId?: number | null;
          clientId?: number | null;
          completedAt?: string | null;
          content: string;
          createdAt: string;
          createdBy: string;
          createdByStaffId?: number | null;
          details?: string | null;
          dueAt?: string | null;
          id?: number;
          parentTaskId?: number | null;
          previousTaskId?: number | null;
          recurrenceFreq?: string | null;
          recurrenceInterval?: number;
          serviceId?: number | null;
          staffId: number;
          stageChangedAt?: string | null;
          stageId?: number | null;
          status: string;
          title: string;
          updatedAt?: string | null;
          updatedBy?: string | null;
          waitingOn?: string | null;
        };
        Update: {
          businessId?: number | null;
          caseId?: number | null;
          clientId?: number | null;
          completedAt?: string | null;
          content?: string;
          createdAt?: string;
          createdBy?: string;
          createdByStaffId?: number | null;
          details?: string | null;
          dueAt?: string | null;
          id?: number;
          parentTaskId?: number | null;
          previousTaskId?: number | null;
          recurrenceFreq?: string | null;
          recurrenceInterval?: number;
          serviceId?: number | null;
          staffId?: number;
          stageChangedAt?: string | null;
          stageId?: number | null;
          status?: string;
          title?: string;
          updatedAt?: string | null;
          updatedBy?: string | null;
          waitingOn?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'tasks_businessid_fkey';
            columns: ['businessId'];
            isOneToOne: false;
            referencedRelation: 'Businesses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'Tasks_caseId_fkey';
            columns: ['caseId'];
            isOneToOne: false;
            referencedRelation: 'Cases';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'tasks_clientid_fkey';
            columns: ['clientId'];
            isOneToOne: false;
            referencedRelation: 'Clients';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'Tasks_createdByStaffId_fkey';
            columns: ['createdByStaffId'];
            isOneToOne: false;
            referencedRelation: 'Staff';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'Tasks_parentTaskId_fkey';
            columns: ['parentTaskId'];
            isOneToOne: false;
            referencedRelation: 'Tasks';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'Tasks_previousTaskId_fkey';
            columns: ['previousTaskId'];
            isOneToOne: true;
            referencedRelation: 'Tasks';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'Tasks_serviceId_fkey';
            columns: ['serviceId'];
            isOneToOne: false;
            referencedRelation: 'Services';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'tasks_staffid_fkey';
            columns: ['staffId'];
            isOneToOne: false;
            referencedRelation: 'Staff';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'Tasks_stageId_fkey';
            columns: ['stageId'];
            isOneToOne: false;
            referencedRelation: 'ServiceStages';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      apply_square_matches: {
        Args: { p_actor_staff: number | null; p_actor_uid: string; p_rows: Json };
        Returns: {
          ambiguous: number;
          appointments_linked: number;
          linked: number;
        }[];
      };
      chat_add_members: {
        Args: {
          p_conversation_id: number;
          p_member_ids: number[];
          p_staff_id: number;
        };
        Returns: undefined;
      };
      chat_assert_member: {
        Args: { p_conversation_id: number; p_staff_id: number };
        Returns: string;
      };
      chat_broadcast: {
        Args: {
          p_conversation_id: number;
          p_event: string;
          p_extra_staff_ids?: number[];
          p_payload: Json;
        };
        Returns: undefined;
      };
      chat_create_group: {
        Args: { p_member_ids: number[]; p_staff_id: number; p_title: string };
        Returns: number;
      };
      chat_delete_message: {
        Args: { p_message_id: number; p_staff_id: number };
        Returns: undefined;
      };
      chat_edit_message: {
        Args: {
          p_body: string;
          p_inline_links?: Json | null;
          p_mentions?: number[] | null;
          p_message_id: number;
          p_staff_id: number;
        };
        Returns: undefined;
      };
      chat_filter_mentions: {
        Args: {
          p_conversation_id: number;
          p_mentions: number[];
          p_staff_id: number;
        };
        Returns: number[];
      };
      chat_inbox: {
        Args: { p_staff_id: number };
        Returns: {
          conversation_id: number;
          created_at: string;
          kind: string;
          last_message_at: string;
          last_message_body: string;
          last_message_deleted: boolean;
          last_message_id: number;
          last_message_kind: string;
          last_message_mentions: number[];
          last_message_sender_staff_id: number;
          last_read_message_id: number;
          muted: boolean;
          title: string;
          unread_count: number;
          unread_mentions: number;
        }[];
      };
      chat_lock_active_staff: {
        Args: { p_staff_ids: number[] };
        Returns: undefined;
      };
      chat_lock_own_message: {
        Args: { p_message_id: number; p_staff_id: number };
        Returns: undefined;
      };
      chat_messages_page: {
        Args: {
          p_before: number | null;
          p_conversation_id: number;
          p_limit: number;
          p_staff_id: number;
        };
        Returns: {
          body: string;
          conversationId: number;
          createdAt: string;
          deletedAt: string | null;
          editedAt: string | null;
          id: number;
          kind: string;
          links: Json;
          senderFirstName: string | null;
          senderLastName: string | null;
          senderStaffId: number | null;
        }[];
      };
      chat_open_direct: {
        Args: { p_other_staff_id: number; p_staff_id: number };
        Returns: number;
      };
      chat_remove_member: {
        Args: {
          p_conversation_id: number;
          p_member_id: number;
          p_staff_id: number;
        };
        Returns: boolean;
      };
      chat_rename_group: {
        Args: {
          p_conversation_id: number;
          p_staff_id: number;
          p_title: string;
        };
        Returns: boolean;
      };
      chat_send_message: {
        Args: {
          p_body: string;
          p_client_key?: string | null;
          p_conversation_id: number;
          p_links?: Json;
          p_mentions?: number[];
          p_staff_id: number;
        };
        Returns: number;
      };
      chat_staff_name: { Args: { p_staff_id: number }; Returns: string };
      chat_staff_topic: { Args: { p_staff_id: number }; Returns: string };
      complete_recurring_task: {
        Args: {
          p_expected_updated_at: string | null;
          p_next_due: string;
          p_task: number;
          p_update: Json;
        };
        Returns: number;
      };
      move_task_stage: {
        Args: {
          p_actor_staff: number | null;
          p_actor_uid: string;
          p_stage: number;
          p_task: number;
          p_update: Json;
        };
        Returns: {
          from_stage: string;
          is_terminal: boolean;
          moved: boolean;
          subitems: number;
          to_stage: string;
        }[];
      };
      search_crm: {
        Args: { max_results?: number; q: string };
        Returns: {
          client_id: number;
          detail: string;
          email: string;
          flag: string;
          id: number;
          kind: string;
          name: string;
          phone: string;
          rank: number;
        }[];
      };
      start_service_item: {
        Args: {
          p_actor_staff: number | null;
          p_actor_uid: string;
          p_business: number | null;
          p_client: number | null;
          p_details: string | null;
          p_due: string | null;
          p_service: number;
          p_staff: number | null;
          p_title: string;
        };
        Returns: {
          stage_name: string;
          subitems: number;
          task_id: number;
        }[];
      };
      task_stage_subitems: {
        Args: {
          p_actor_staff: number | null;
          p_actor_uid: string;
          p_stage: number | null;
          p_task: number;
        };
        Returns: number;
      };
      update_service_stage: {
        Args: {
          p_actor_uid: string;
          p_service: number;
          p_stage: number;
          p_update: Json;
        };
        Returns: {
          createdAt: string;
          createdBy: string;
          id: number;
          isTerminal: boolean;
          name: string;
          position: number;
          serviceId: number;
        }[];
        SetofOptions: {
          from: '*';
          to: 'ServiceStages';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  'public'
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] &
        DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] &
        DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema['Enums']
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
