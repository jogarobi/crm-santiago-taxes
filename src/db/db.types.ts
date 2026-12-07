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
          caseId: number | null;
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
          caseId?: number | null;
          createdAt?: string;
          createdBy: string;
          id?: number;
          isTerminal?: boolean;
          name: string;
          position: number;
          serviceId: number;
        };
        Update: {
          caseId?: number | null;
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
            foreignKeyName: 'ServiceStages_caseId_fkey';
            columns: ['caseId'];
            isOneToOne: false;
            referencedRelation: 'Cases';
            referencedColumns: ['id'];
          },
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
          caseId: number | null;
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
          caseId?: number | null;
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
          caseId?: number | null;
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
            foreignKeyName: 'ServiceTaskTemplates_caseId_fkey';
            columns: ['caseId'];
            isOneToOne: false;
            referencedRelation: 'Cases';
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
      case_template_tasks: {
        Args: {
          p_actor_staff: number | null;
          p_actor_uid: string;
          p_case: number;
          p_stage: number | null;
        };
        Returns: number;
      };
      complete_recurring_task: {
        Args: {
          p_expected_updated_at: string | null;
          p_next_due: string;
          p_task: number;
          p_update: Json;
        };
        Returns: number;
      };
      customize_case_stages: {
        Args: { p_actor_uid: string; p_case: number };
        Returns: boolean;
      };
      move_case_stage: {
        Args: {
          p_actor_staff: number | null;
          p_actor_uid: string;
          p_case: number;
          p_stage: number;
          p_update: Json;
        };
        Returns: {
          is_terminal: boolean;
          moved: boolean;
          stage_name: string;
          tasks_created: number;
          was_closed: boolean;
        }[];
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
      open_case: {
        Args: {
          p_actor_staff: number | null;
          p_actor_uid: string;
          p_business: number | null;
          p_client: number | null;
          p_due: string | null;
          p_next_step: string | null;
          p_service: number;
          p_staff: number | null;
        };
        Returns: {
          case_id: number;
          tasks_created: number;
        }[];
      };
      reset_case_stages: {
        Args: { p_actor_uid: string; p_case: number };
        Returns: undefined;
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
      update_case_stage_definition: {
        Args: {
          p_actor_uid: string;
          p_service: number;
          p_stage: number;
          p_update: Json;
        };
        Returns: {
          caseId: number | null;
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
      update_service_stage: {
        Args: {
          p_actor_uid: string;
          p_service: number;
          p_stage: number;
          p_update: Json;
        };
        Returns: {
          caseId: number | null;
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
